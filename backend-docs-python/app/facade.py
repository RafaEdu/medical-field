from datetime import datetime, timezone
from typing import Any, Optional

from app.email_service import EmailSenderService
from app.pdf_generator import FichaPdfGenerator
from app.repository import AtendimentoRepository


class AtendimentoNotFoundError(LookupError):
    """Lançada quando o atendimento solicitado não existe no PostgreSQL."""


class MissingDestinationEmailError(ValueError):
    """Lançada quando não há e-mail destino informado nem cadastrado no paciente."""


class FichaAtendimentoFacade:
    """
    [PADRÃO DE PROJETO: FACADE PATTERN — Fachada de Documentos & E-mail]
    - O que faz: Fornece uma interface única e simples (`gerar_ficha_pdf` e `enviar_ficha_por_email`)
      para ocultar a complexidade de três subsistemas independentes:
      1) `AtendimentoRepository` (`app/repository.py`): busca SQL consolidada no PostgreSQL.
      2) `FichaPdfGenerator` (`app/pdf_generator.py`): diagramação e renderização A4 em memória via ReportLab.
      3) `EmailSenderService` (`app/email_service.py`): montagem MIME multipart e despacho SMTP TLS/SSL.
    - Onde é acionado no projeto:
      • Interno: Rotas FastAPI em `main.py` (`gerar_pdf_atendimento` e `enviar_email_atendimento`).
      • Outro lado (Portal Web): Botões de "Baixar PDF" e "Enviar por E-mail" em `web-admin/src/pages/AtendimentosPage.tsx`
        através de `docsApi.downloadFichaPdf` e `docsApi.enviarFichaEmail` (`web-admin/src/services/api.ts`).
    """

    def __init__(
        self,
        repository: Optional[AtendimentoRepository] = None,
        pdf_generator: Optional[FichaPdfGenerator] = None,
        email_sender: Optional[EmailSenderService] = None,
    ) -> None:
        self.repository = repository or AtendimentoRepository()
        self.pdf_generator = pdf_generator or FichaPdfGenerator()
        self.email_sender = email_sender or EmailSenderService()

    def gerar_ficha_pdf(self, atendimento_id: str) -> tuple[bytes, str, dict[str, Any]]:
        dados = self.repository.find_atendimento_completo(atendimento_id)
        if not dados:
            raise AtendimentoNotFoundError(f"Atendimento não encontrado: {atendimento_id}")

        pdf_bytes = self.pdf_generator.generate(dados)
        short_id = str(dados["atendimento_id"])[:8]
        filename = f"ficha-atendimento-{short_id}.pdf"
        return pdf_bytes, filename, dados

    def enviar_ficha_por_email(
        self,
        atendimento_id: str,
        email_destino: Optional[str] = None,
    ) -> dict[str, Any]:
        pdf_bytes, filename, dados = self.gerar_ficha_pdf(atendimento_id)

        destino = (email_destino or "").strip() or (dados.get("pessoa_email") or "").strip()
        if not destino or "@" not in destino:
            raise MissingDestinationEmailError(
                "E-mail de destino não informado e o paciente não possui 'email_contato' válido."
            )

        paciente_nome = dados.get("pessoa_nome") or "Paciente"
        protocolo = dados.get("protocolo_triagem") or "Emergência"
        profissional = f"{dados.get('profissional_nome', '')} ({dados.get('profissional_registro', '')})"

        subject = f"[MedicalField] Ficha de Atendimento de Emergência — {paciente_nome}"
        text_body = (
            f"Olá,\n\n"
            f"Segue em anexo a Ficha de Atendimento de Emergência gerada pelo sistema MedicalField.\n\n"
            f"Paciente: {paciente_nome}\n"
            f"Protocolo de Triagem: {protocolo}\n"
            f"Escala de Glasgow: {dados.get('escala_glasgow')}/15\n"
            f"Profissional Responsável: {profissional}\n"
            f"ID do Atendimento: {dados.get('atendimento_id')}\n\n"
            f"Atenciosamente,\n"
            f"Equipe MedicalField"
        )
        html_body = f"""
        <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 600px;">
            <div style="background: #0F2C59; color: #ffffff; padding: 16px 20px; border-radius: 8px 8px 0 0;">
                <h2 style="margin: 0; font-size: 18px;">MedicalField — Ficha de Atendimento</h2>
                <p style="margin: 4px 0 0; font-size: 12px; color: #dbeafe;">Prontuário Médico de Emergência</p>
            </div>
            <div style="border: 1px solid #cbd5e1; border-top: none; padding: 20px; border-radius: 0 0 8px 8px;">
                <p>Olá,</p>
                <p>Segue em anexo o PDF oficial da <strong>Ficha de Atendimento de Emergência</strong>.</p>
                <table style="width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 14px;">
                    <tr><td style="padding: 6px 0; color: #64748b;"><strong>Paciente:</strong></td><td>{paciente_nome}</td></tr>
                    <tr><td style="padding: 6px 0; color: #64748b;"><strong>Triagem:</strong></td><td>{protocolo}</td></tr>
                    <tr><td style="padding: 6px 0; color: #64748b;"><strong>Escala de Glasgow:</strong></td><td>{dados.get('escala_glasgow')}/15</td></tr>
                    <tr><td style="padding: 6px 0; color: #64748b;"><strong>Profissional:</strong></td><td>{profissional}</td></tr>
                    <tr><td style="padding: 6px 0; color: #64748b;"><strong>ID:</strong></td><td><code>{dados.get('atendimento_id')}</code></td></tr>
                </table>
                <p style="font-size: 12px; color: #64748b;">
                    Documento emitido e rastreado conforme diretrizes LGPD.
                </p>
            </div>
        </div>
        """

        self.email_sender.send_ficha_pdf(
            to_email=destino,
            subject=subject,
            text_body=text_body,
            html_body=html_body,
            pdf_bytes=pdf_bytes,
            pdf_filename=filename,
        )

        return {
            "status": "sent",
            "atendimento_id": str(dados["atendimento_id"]),
            "paciente": paciente_nome,
            "email_destino": destino,
            "filename": filename,
            "sent_at": datetime.now(timezone.utc).isoformat(),
        }
