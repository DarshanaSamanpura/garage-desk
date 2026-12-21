"""Documents and reports over HTTP — PDFs to download, CSV exports, the garage summary.

DERIVED FROM AGENT.md §5 (Documents & export, Reports). Thin adapters over
``agent/services/documents``: the service renders through the read capabilities
that guard the data, so a column hidden from the caller never reaches the file.
"""

from __future__ import annotations

import base64
from typing import Any

from fastapi import APIRouter, Depends
from fastapi.responses import Response

from agent.authz import Principal
from agent.routes.identity import get_principal
from agent.services import documents as d

router = APIRouter()


def _download(name: str, content_type: str, content: bytes) -> Response:
    return Response(content, media_type=content_type,
                    headers={"Content-Disposition": f'attachment; filename="{name}"'})


@router.get("/api/documents/{kind}/{record_id}")
def render_pdf(kind: str, record_id: str, principal: Principal = Depends(get_principal)) -> Response:  # noqa: B008
    """An estimate (record = the job), invoice or statement (record = the customer) as a PDF."""
    pdf = d.render_pdf(principal, kind, record_id)
    return _download(pdf["filename"], pdf["content_type"], base64.b64decode(pdf["content_base64"]))


@router.get("/api/reports/garage-summary")
def garage_summary(week_of: str | None = None, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return d.garage_summary(principal, week_of)


@router.get("/api/reports/{report}/csv")
def export_csv(report: str, principal: Principal = Depends(get_principal)) -> Response:  # noqa: B008
    csv = d.export_csv(principal, report)
    return _download(csv["filename"], csv["content_type"], csv["content"].encode("utf-8"))
