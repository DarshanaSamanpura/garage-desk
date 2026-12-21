"""Verifying a person's email — the check Cradle asks before anyone joins a company
by invitation.

DERIVED FROM AGENT.md §10 → Roles and groups (Tenancy: multi — invited staff join
only after clicking an emailed verification link) and CRADLE-DECISIONS.md #53;
backend/CLAUDE.md → "Verifying invited emails".

1. A signed-in person asks for a link (``send_link``); it is emailed through the
   local SMTP server (§11) and is good for 24 hours, once.
2. Following it (``confirm``) marks that person's address verified.
3. ``verified`` is installed as Cradle's email verifier at import: an invited person
   joins the inviting company at their next sign-in, or when the app calls
   ``POST /api/me/invitation`` — Cradle does the joining; this only answers whether the
   address is proven.

Not capabilities: like Cradle's registration and invitation steps they run for the
person themselves, before they belong to a company and hold anything.
"""

from __future__ import annotations

import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from agent.authz import tenancy
from agent.garage_settings import garage_settings
from agent.services.messaging._mail import Email, deliver
from agent.transactions import connection, transactional

LINK_HOURS = 24


class VerificationError(Exception):
    """A link that is unknown, used or expired — one answer for all three."""


@transactional
def _new_link(user_id: str) -> tuple[str, str]:
    with connection().cursor() as cur:
        cur.execute("SELECT email FROM users WHERE id = %s", (uuid.UUID(user_id),))
        row = cur.fetchone()
        if row is None:
            raise VerificationError("no such person")
        token = secrets.token_urlsafe(32)
        cur.execute("INSERT INTO email_verifications (id, user_id, email, token_hash, expires_at) "
                    "VALUES (%s, %s, %s, %s, %s)",
                    (uuid.uuid4(), uuid.UUID(user_id), row["email"].lower().strip(),
                     _hash(token), datetime.now(UTC) + timedelta(hours=LINK_HOURS)))
        return row["email"], token


def send_link(user_id: str) -> dict[str, Any]:
    """Email a signed-in person a link proving they control their address. The send
    happens after the link is stored, with no transaction held."""
    email, token = _new_link(user_id)
    link = f"{garage_settings().app_base_url}/verify-email?token={token}"
    deliver(Email(to=email, subject="Confirm your email for Garage Desk",
                  body=f"Open this link within {LINK_HOURS} hours to confirm your email:\n\n{link}\n"))
    return {"sent_to": email}


@transactional
def confirm(token: str) -> dict[str, Any]:
    """Use a link: mark its person's address verified."""
    with connection().cursor() as cur:
        cur.execute("UPDATE email_verifications SET verified_at = now() WHERE token_hash = %s "
                    "AND verified_at IS NULL AND expires_at > now() RETURNING user_id, email",
                    (_hash(token.strip()),))
        row = cur.fetchone()
    if row is None:
        raise VerificationError("this link is not valid, has been used, or has expired")
    return {"user_id": str(row["user_id"]), "email": row["email"]}


@transactional
def verified(user_id: str, email: str) -> bool:
    """Cradle's question: has this person proved they control this address?"""
    with connection().cursor() as cur:
        cur.execute("SELECT 1 FROM email_verifications WHERE user_id = %s AND email = %s "
                    "AND verified_at IS NOT NULL", (uuid.UUID(user_id), email.lower().strip()))
        return cur.fetchone() is not None


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


tenancy.install_email_verifier(verified)
