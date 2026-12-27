"""API settings, read from environment variables. Pipeline secrets are deliberately not listed here."""
from pathlib import Path
from typing import Literal

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings

SERVER = Path(__file__).parents[2]


class Settings(BaseSettings):
    database_url: SecretStr | None = None  # checked at startup, so the contract can be exported without it
    allowed_origins: str = ""  # comma-separated
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    bad_input_tests: Path = SERVER / "reports" / "bad_input_tests.json"

    @field_validator("allowed_origins")
    @classmethod
    def exact_addresses(cls, value: str) -> str:
        if "*" in value:
            raise ValueError("ALLOWED_ORIGINS must list exact addresses, never *")
        return value

    @property
    def origins(self) -> list[str]:
        return [origin.strip().rstrip("/") for origin in self.allowed_origins.split(",") if origin.strip()]
