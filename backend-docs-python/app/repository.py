from datetime import datetime, timezone
from typing import Any, Optional
from uuid import UUID

import psycopg2
from psycopg2.extras import RealDictCursor

from app.config import settings


def is_valid_uuid(value: Optional[str]) -> bool:
    if not value:
        return False
    try:
        UUID(str(value).strip())
        return True
    except (ValueError, TypeError):
        return False


class AtendimentoRepository:
    """
    [PADRÃO DE PROJETO: REPOSITORY PATTERN — API Docs Python]
    - O que faz: Encapsula todas as conexões e queries SQL (`psycopg2`) ao PostgreSQL.
    - Como funciona: Busca os dados consolidados do atendimento (`INNER JOIN` entre
      `atendimentos`, `prontuarios`, `pessoas` e `profissionais`) e grava logs LGPD.
    - Onde é acionado no projeto:
      • Interno: `FichaAtendimentoFacade` (`app/facade.py` -> `gerar_ficha_pdf`) e
        `lgpd_audit_middleware` (`main.py` -> `insert_audit_log`).
      • Outro lado (Cliente): Portal Web (`web-admin/src/services/api.ts` -> `docsApi.downloadFichaPdf` e `docsApi.enviarFichaEmail`).
    """

    def _connect(self):
        return psycopg2.connect(settings.database_url)

    def check_connection(self) -> bool:
        try:
            with self._connect() as conn:
                with conn.cursor() as cur:
                    cur.execute("SELECT 1")
            return True
        except Exception:
            return False

    def find_atendimento_completo(self, atendimento_id: str) -> Optional[dict[str, Any]]:
        if not is_valid_uuid(atendimento_id):
            return None

        query = """
            SELECT
                a.id AS atendimento_id,
                a.escala_glasgow,
                a.protocolo_triagem,
                a.sinais_vitais,
                a.medicamentos_aplicados,
                a.observacoes,
                a.data_atendimento,
                a.updated_at AS atendimento_updated_at,

                pr.id AS prontuario_id,
                pr.tipo_sanguineo,
                pr.alergias,
                pr.historico_clinico,

                pe.id AS pessoa_id,
                pe.nome AS pessoa_nome,
                pe.cpf AS pessoa_cpf,
                pe.data_nascimento AS pessoa_data_nascimento,
                pe.email_contato AS pessoa_email,
                pe.telefone_contato AS pessoa_telefone,

                prof.id AS profissional_id,
                prof.nome AS profissional_nome,
                prof.registro AS profissional_registro,
                prof.cargo AS profissional_cargo
            FROM atendimentos a
            INNER JOIN prontuarios pr ON pr.id = a.prontuario_id
            INNER JOIN pessoas pe ON pe.id = pr.pessoa_id
            INNER JOIN profissionais prof ON prof.id = a.profissional_id
            WHERE a.id = %s
            LIMIT 1
        """

        with self._connect() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(query, (str(UUID(atendimento_id)),))
                row = cur.fetchone()
                return dict(row) if row else None

    def insert_audit_log(
        self,
        *,
        ip_cliente: str,
        profissional_id: Optional[str],
        metodo_http: str,
        rota: str,
        status_code: int,
        tempo_processamento_ms: int,
        origem: str = "ONLINE",
    ) -> None:
        valid_prof_id = str(UUID(profissional_id)) if is_valid_uuid(profissional_id) else None

        query = """
            INSERT INTO audit_logs (
                data_hora, ip_cliente, profissional_id,
                metodo_http, rota, status_code, tempo_processamento_ms, origem
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        """

        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    query,
                    (
                        datetime.now(timezone.utc),
                        ip_cliente[:100],
                        valid_prof_id,
                        metodo_http.upper()[:10],
                        rota[:500],
                        int(status_code),
                        max(0, int(tempo_processamento_ms)),
                        origem,
                    ),
                )
            conn.commit()
