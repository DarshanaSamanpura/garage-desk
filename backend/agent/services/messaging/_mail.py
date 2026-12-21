"""Delivery mechanics — email over SMTP, SMS into the stub. No model call, no
decisions: the capabilities in ``send.py`` decide and gate, this only delivers
(CRADLE-DECISIONS.md #61, layer 1).

Tests and the walkthrough install their own transport with ``install_transport``;
by default email goes to the developer's local mail catcher (AGENT.md §11). SMS
is never sent anywhere — Garage Desk has only the stub (§10 hard gate).
"""

from __future__ import annotations

import logging
import smtplib
from collections.abc import Callable
from dataclasses import dataclass
from email.message import EmailMessage

from agent.garage_settings import garage_settings

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class Email:
    to: str
    subject: str
    body: str


class DeliveryFailed(Exception):
    """The mail server refused or could not be reached; nothing was sent."""


def _smtp(email: Email) -> None:
    settings = garage_settings()
    message = EmailMessage()
    message["From"], message["To"], message["Subject"] = settings.smtp_from, email.to, email.subject
    message.set_content(email.body)
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port,
                          timeout=settings.smtp_timeout_s) as server:
            server.send_message(message)
    except (OSError, smtplib.SMTPException) as err:
        log.warning("SMTP delivery to %s failed: %s", email.to, err)
        raise DeliveryFailed(f"the mail server did not accept the email ({err})") from err


_transport: Callable[[Email], None] = _smtp


def install_transport(transport: Callable[[Email], None] | None) -> None:
    """Replace how email is delivered (tests); ``None`` restores SMTP."""
    global _transport
    _transport = _smtp if transport is None else transport


def deliver(email: Email) -> None:
    _transport(email)
