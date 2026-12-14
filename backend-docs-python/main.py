import logging
import time
from typing import Optional

import jwt
from fastapi import Body, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel

from app.config import settings
from app.email_service import SmtpNotConfiguredError
from app.facade import (
    AtendimentoNotFoundError,
    FichaAtendimentoFacade,
    MissingDestinationEmailError,
)
from app.repository import AtendimentoRepository, is_valid_uuid

logger = logging.getLogger("api-docs-python")

app = FastAPI(
    title="MedicalField Docs API",
    description="API 2 — Geração de Ficha de Atendimento em PDF (ReportLab) e envio por e-mail (Facade Pattern).",
    version="1.0.0",
)

repository = AtendimentoRepository()
facade = FichaAtendimentoFacade(repository=repository)

PUBLIC_PATHS = {"/health"}


def extract_client_ip(request: Request) -> str:
    real_ip = request.headers.get("x-real-ip")
    if real_ip and real_ip.strip():
        return real_ip.strip()

    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for and forwarded_for.strip():
        return forwarded_for.split(",")[0].strip()

    if request.client and request.client.host:
        return request.client.host

    return "unknown"


# =============================================================================
# [PADRÃO DE PROJETO: CHAIN OF RESPONSIBILITY — Middlewares HTTP na API Docs Python]
# - Como funciona (ordem LIFO do Starlette/FastAPI):
#   • Elo externo (`lgpd_audit_middleware`): captura IP (`X-Real-IP` / `X-Forwarded-For`),
#     mede a latência, repassa com `await call_next(request)` e grava em `audit_logs`
#     via `repository.insert_audit_log()` (inclusive quando o elo seguinte barra com 401).
#   • Elo interno (`jwt_auth_middleware`): valida o JWT `HS256` emitido pela API Java
#     ou interrompe a cadeia retornando `401 Unauthorized`.
# - Onde é acionado no outro lado do projeto:
#   • Portal Web (`web-admin/src/services/api.ts` -> `docsApi.downloadFichaPdf` e `docsApi.enviarFichaEmail`
#     acionados em `AtendimentosPage.tsx`), enviando o header `Authorization: Bearer <token>`.
# =============================================================================


@app.middleware("http")
async def jwt_auth_middleware(request: Request, call_next):
    request.state.profissional_id = None
    request.state.auth_user = None

    if request.method == "OPTIONS" or request.url.path in PUBLIC_PATHS:
        return await call_next(request)

    auth_header = request.headers.get("authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return JSONResponse(
            status_code=401,
            content={
                "error": "Unauthorized",
                "message": "Token Bearer ausente ou malformado.",
            },
        )

    token = auth_header[len("Bearer ") :].strip()
    if not token:
        return JSONResponse(
            status_code=401,
            content={"error": "Unauthorized", "message": "Token JWT vazio."},
        )

    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
        raw_sub = payload.get("sub") or payload.get("profissional_id")
        request.state.profissional_id = raw_sub if is_valid_uuid(raw_sub) else None
        request.state.auth_user = payload
    except jwt.ExpiredSignatureError:
        return JSONResponse(
            status_code=401,
            content={"error": "Unauthorized", "message": "Token JWT expirado."},
        )
    except jwt.InvalidTokenError:
        return JSONResponse(
            status_code=401,
            content={"error": "Unauthorized", "message": "Token JWT inválido."},
        )

    return await call_next(request)


@app.middleware("http")
async def lgpd_audit_middleware(request: Request, call_next):
    if request.method == "OPTIONS":
        return await call_next(request)

    start = time.perf_counter()
    status_code = 500
    try:
        response = await call_next(request)
        status_code = response.status_code
        return response
    finally:
        elapsed_ms = max(0, int(round((time.perf_counter() - start) * 1000)))
        query_str = f"?{request.url.query}" if request.url.query else ""
        full_route = f"/api/docs{request.url.path}{query_str}"
        prof_id = getattr(request.state, "profissional_id", None)
        client_ip = extract_client_ip(request)

        try:
            repository.insert_audit_log(
                ip_cliente=client_ip,
                profissional_id=prof_id,
                metodo_http=request.method,
                rota=full_route,
                status_code=status_code,
                tempo_processamento_ms=elapsed_ms,
                origem="ONLINE",
            )
        except Exception as exc:
            logger.error("Falha ao persistir auditoria LGPD em audit_logs: %s", exc)


# CORS registrado por último para envolver toda a cadeia (incluindo respostas 401 e preflight OPTIONS)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)


# =============================================================================
# Schemas e Rotas
# =============================================================================


class EnviarEmailRequest(BaseModel):
    email_destino: Optional[str] = None
    email: Optional[str] = None


@app.get("/health")
def health_check():
    db_ok = repository.check_connection()
    return {
        "service": "api-docs-python",
        "status": "online",
        "database": "connected" if db_ok else "disconnected",
        "smtp_configured": settings.smtp_configured,
    }


# [CLIENTE DO FACADE PATTERN]: As rotas abaixo delegam todo o fluxo ao `FichaAtendimentoFacade` (`app/facade.py`)
@app.get("/atendimento/{atendimento_id}/pdf")
def gerar_pdf_atendimento(
    atendimento_id: str,
    download: bool = Query(default=True, description="Forçar download como anexo"),
):
    try:
        pdf_bytes, filename, _ = facade.gerar_ficha_pdf(atendimento_id)
    except AtendimentoNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    disposition = "attachment" if download else "inline"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'{disposition}; filename="{filename}"'},
    )


@app.post("/atendimento/{atendimento_id}/email")
def enviar_email_atendimento(
    atendimento_id: str,
    payload: Optional[EnviarEmailRequest] = Body(default=None),
):
    email_destino = None
    if payload is not None:
        email_destino = payload.email_destino or payload.email

    try:
        result = facade.enviar_ficha_por_email(
            atendimento_id=atendimento_id,
            email_destino=email_destino,
        )
        return result
    except AtendimentoNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except MissingDestinationEmailError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except SmtpNotConfiguredError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Erro ao enviar e-mail SMTP")
        raise HTTPException(
            status_code=502,
            detail=f"Falha ao enviar e-mail via servidor SMTP: {exc}",
        ) from exc
