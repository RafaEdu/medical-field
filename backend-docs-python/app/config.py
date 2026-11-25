import os
from dataclasses import dataclass
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")


@dataclass(frozen=True)
class Settings:
    database_url: str = os.getenv(
        "DATABASE_URL",
        "postgresql://postgres:postgres@localhost:5432/medicalfield",
    ).strip()
    jwt_secret: str = os.getenv(
        "JWT_SECRET",
        "eb419e28f4bf3483eb8e8639c896caaf7509a53dc28cc2bd3369b4dd4d6822d9",
    ).strip()
    smtp_host: str = os.getenv("SMTP_HOST", "").strip()
    smtp_port: int = int(os.getenv("SMTP_PORT", "587").strip() or "587")
    smtp_user: str = os.getenv("SMTP_USER", "").strip()
    smtp_pass: str = os.getenv("SMTP_PASS", "").strip()
    smtp_from: str = (
        os.getenv("SMTP_FROM", "").strip()
        or os.getenv("SMTP_USER", "noreply@medicalfield.local").strip()
    )
    smtp_use_tls: bool = os.getenv("SMTP_USE_TLS", "true").strip().lower() in (
        "1",
        "true",
        "yes",
    )
    smtp_use_ssl: bool = os.getenv("SMTP_USE_SSL", "false").strip().lower() in (
        "1",
        "true",
        "yes",
    )

    @property
    def smtp_configured(self) -> bool:
        return bool(self.smtp_host and self.smtp_port)


settings = Settings()
