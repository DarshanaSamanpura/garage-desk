"""Photos on a finding — what the mechanic saw, for the advisor who prices it.

DERIVED FROM AGENT.md §5 (Estimates: ``estimate:attach_photo``,
``estimate:view_photo``) and Decision 80. Up to five JPEG or PNG photos per
estimate, each at most 5 MB, kept with the estimate in the company's database.
Customers never see them (they never log in, §3). A photo is read only through
an estimate the caller can see.
"""

from __future__ import annotations

import base64
import binascii
import uuid
from typing import Any

from agent.authz import Principal, requires
from agent.services.errors import Invalid, Refused
from agent.services.workshop._scope import one, tenant_of, uuid_or_missing, visible
from agent.transactions import connection, transactional

MAX_PHOTOS = 5
MAX_BYTES = 5 * 1024 * 1024
_TYPES = ("image/jpeg", "image/png")


@requires("estimate:attach_photo", risk="write", entity="estimate_id", audit_fields=("id",))
@transactional
def attach_photo(principal: Principal, estimate_id: str, content_type: str,
                 content_base64: str) -> dict[str, Any]:
    """Attach a photo (JPEG or PNG, base64, 5 MB at most) to an estimate — up to five."""
    content = _decoded(content_type, content_base64)
    estimate = _estimate(principal, estimate_id)
    with connection().cursor() as cur:
        cur.execute("SELECT count(*) AS n FROM estimate_photos WHERE estimate_id = %s",
                    (estimate["id"],))
        if (cur.fetchone() or {"n": 0})["n"] >= MAX_PHOTOS:
            raise Refused(f"an estimate takes at most {MAX_PHOTOS} photos")
        cur.execute("INSERT INTO estimate_photos (id, tenant_id, garage, estimate_id, content_type, "
                    "content, uploaded_by) VALUES (%s, %s, %s, %s, %s, %s, %s) "
                    "RETURNING id, estimate_id, content_type, uploaded_at",
                    (uuid.uuid4(), tenant_of(principal), estimate["garage"], estimate["id"],
                     content_type, content, principal.id))
        row = one(list(cur.fetchall()), "photo", estimate_id)
    return {**row, "id": str(row["id"]), "estimate_id": str(row["estimate_id"])}


@requires("estimate:view_photo", risk="read", entity="photo_id")
@transactional
def view_photo(principal: Principal, photo_id: str) -> dict[str, Any]:
    """One photo on an estimate you can see, base64-encoded."""
    clause, params = visible(principal, "estimate")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, estimate_id, content_type, content FROM estimate_photos "  # nosec B608
                    f"WHERE id = %s AND estimate_id IN (SELECT id FROM estimates WHERE {clause})",
                    [uuid_or_missing(photo_id, "photo"), *params])
        photo = one(list(cur.fetchall()), "photo", photo_id)
    return {"id": str(photo["id"]), "estimate_id": str(photo["estimate_id"]),
            "content_type": photo["content_type"],
            "content_base64": base64.b64encode(bytes(photo["content"])).decode("ascii")}


def _photo_ids(cur: Any, estimate_id: Any) -> list[str]:
    cur.execute("SELECT id FROM estimate_photos WHERE estimate_id = %s ORDER BY uploaded_at",
                (estimate_id,))
    return [str(r["id"]) for r in cur.fetchall()]


def _decoded(content_type: str, content_base64: str) -> bytes:
    if content_type not in _TYPES:
        raise Invalid("a photo is a JPEG or PNG")
    try:
        content = base64.b64decode(content_base64, validate=True)
    except (binascii.Error, ValueError):
        raise Invalid("the photo is not valid base64") from None
    if not content or len(content) > MAX_BYTES:
        raise Invalid("a photo must be between 1 byte and 5 MB")
    return content


def _estimate(principal: Principal, estimate_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "estimate")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, garage FROM estimates WHERE id = %s AND {clause}",  # nosec B608
                    [uuid_or_missing(estimate_id, "estimate"), *params])
        return one(list(cur.fetchall()), "estimate", estimate_id)
