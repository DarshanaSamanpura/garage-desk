"""Garage Desk's own settings — kept apart from Cradle's ``agent/settings.py`` so a
Cradle upgrade never collides with them. Read from the same ``backend/.env``.

DERIVED FROM AGENT.md §7 → Models (the project's two model settings) and §11
(the developer's local SMTP server).
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

_ENV_FILE = Path(__file__).resolve().parent.parent / ".env"


class GarageSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_ENV_FILE) if _ENV_FILE.exists() else None,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    #: The developer's local mail catcher (smtp4dev, Mailpit) — AGENT.md §11.
    smtp_host: str = "localhost"
    smtp_port: int = 25
    smtp_from: str = "Garage Desk <no-reply@garagedesk.local>"
    #: Bounded so a slow or absent mail server cannot stall a send.
    smtp_timeout_s: float = 5.0
    #: Where people open Garage Desk — the verification link points there.
    app_base_url: str = "http://localhost:5173"
    #: AGENT.md §7 → Models.
    customer_reply_model: str = "anthropic/claude-haiku-4-5-20251001"
    invoice_vision_model: str = "anthropic/claude-sonnet-5-5"


@lru_cache(maxsize=1)
def garage_settings() -> GarageSettings:
    return GarageSettings()
