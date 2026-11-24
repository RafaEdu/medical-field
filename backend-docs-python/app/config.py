import os
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Settings:
    database_url: str = os.getenv(
        "DATABASE_URL",
        "postgresql://postgres:postgres@localhost:5432/medicalfield",
    )
    jwt_secret: str = os.getenv(
        "JWT_SECRET",
        "eb419e28f4bf3483eb8e8639c896caaf7509a53dc28cc2bd3369b4dd4d6822d9",
    )
    smtp_host: str = os.getenv("SMTP_HOST", "")
    smtp_port: int = int(os.getenv("SMTP_PORT", "587"))
    smtp_user: str = os.getenv("SMTP_USER", "")
    smtp_pass: str = os.getenv("SMTP_PASS", "")
    smtp_from: str = os.getenv("SMTP_FROM", "") or os.getenv(
        "SMTP_USER", "noreply@medicalfield.local"
    )
    smtp_use_tls: bool = os.getenv("SMTP_USE_TLS", "true").lower() in (
        "1",
        "true",
        "yes",
    )
    smtp_use_ssl: bool = os.getenv("SMTP_USE_SSL", "false").lower() in (
        "1",
        "true",
        "yes",
    )

    @property
    def smtp_configured(self) -> bool:
        return bool(self.smtp_host and self.smtp_port)


settings = Settings()
