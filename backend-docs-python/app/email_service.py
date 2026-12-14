import smtplib
from email.message import EmailMessage

from app.config import settings


class SmtpNotConfiguredError(RuntimeError):
    """Lançada quando o servidor SMTP ainda não foi configurado nas variáveis de ambiente."""


class EmailSenderService:
    """
    [SUBSISTEMA 3 DO FACADE PATTERN — Despacho de E-mail (SMTP)]
    - O que faz: Monta o `EmailMessage` (texto + HTML + anexo PDF) e envia via `smtplib` (TLS ou SSL).
    - Encapsulado por: `FichaAtendimentoFacade.enviar_ficha_por_email()` em `app/facade.py`,
      acionado pelo Portal Web via `POST /api/docs/atendimento/{id}/email` (`docsApi.enviarFichaEmail`).
    """

    def send_ficha_pdf(
        self,
        *,
        to_email: str,
        subject: str,
        text_body: str,
        html_body: str,
        pdf_bytes: bytes,
        pdf_filename: str,
    ) -> None:
        if not settings.smtp_configured:
            raise SmtpNotConfiguredError(
                "SMTP não configurado no servidor. Defina SMTP_HOST, SMTP_PORT, "
                "SMTP_USER, SMTP_PASS e SMTP_FROM em backend-docs-python/.env ou ecosystem.config.js."
            )

        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = settings.smtp_from
        msg["To"] = to_email
        msg.set_content(text_body)
        msg.add_alternative(html_body, subtype="html")
        msg.add_attachment(
            pdf_bytes,
            maintype="application",
            subtype="pdf",
            filename=pdf_filename,
        )

        if settings.smtp_use_ssl:
            with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=20) as server:
                if settings.smtp_user and settings.smtp_pass:
                    server.login(settings.smtp_user, settings.smtp_pass)
                server.send_message(msg)
        else:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as server:
                server.ehlo()
                if settings.smtp_use_tls:
                    server.starttls()
                    server.ehlo()
                if settings.smtp_user and settings.smtp_pass:
                    server.login(settings.smtp_user, settings.smtp_pass)
                server.send_message(msg)
