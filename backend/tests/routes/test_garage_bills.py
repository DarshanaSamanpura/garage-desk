"""Uploading a supplier bill from the app (AGENT.md §5 → Supplier bills & payables):
the route is a thin adapter, so who may upload is the capability's decision."""

from __future__ import annotations

import base64

import psycopg
from fastapi.testclient import TestClient

from agent import garage_groups
from tests.events.conftest import wait_until
from tests.routes.test_authz_routes import _sql
from tests.routes.test_garage_access import (  # noqa: F401
    Headers,
    _company_admin,
    _join,
    _tenant,
    mail,
)

PDF = base64.b64encode(b"%PDF-1.4 a bill").decode()


def _in_group(client: TestClient, url: str, admin: Headers, headers: Headers, email: str,
              group: str) -> Headers:
    user = _sql(url, "SELECT id FROM users WHERE email = %s", email)[0]["id"]
    gid = next(g["id"] for g in client.get("/api/admin/groups", headers=admin).json()["items"]
               if g["name"] == group)
    assert client.put(f"/api/admin/groups/{gid}/members/{user}", headers=admin).status_code == 204
    return headers


def test_a_storekeeper_uploads_a_bill_and_a_mechanic_cannot(
        per_user_client: TestClient, postgres_url: str, mail: list) -> None:  # noqa: F811
    c = per_user_client
    admin = _company_admin(c, postgres_url, "ceo@nissan.example", "Nissan")
    garage_groups.apply(c, admin)
    with psycopg.connect(postgres_url) as conn:
        conn.execute("INSERT INTO garages VALUES (%s, 'colombo', 'Colombo')",
                     (_tenant(postgres_url, "ceo@nissan.example"),))
    store = _in_group(c, postgres_url, admin, _join(c, admin, mail, "s@nissan.example"),
                      "s@nissan.example", "storekeepers")
    mechanic = _in_group(c, postgres_url, admin, _join(c, admin, mail, "m@nissan.example"),
                         "m@nissan.example", "mechanics")
    bill = {"filename": "CAP-24117.pdf", "content_type": "application/pdf",
            "content_base64": PDF, "garage": "colombo"}

    assert wait_until(lambda: c.post("/api/supplier-bills", json=bill, headers=store).status_code
                      == 201)
    uploaded = _sql(postgres_url, "SELECT filename, garage FROM bill_documents")
    assert [(r["filename"], r["garage"]) for r in uploaded] == [("CAP-24117.pdf", "colombo")]
    assert c.post("/api/supplier-bills", json=bill, headers=mechanic).status_code == 403
    assert c.post("/api/supplier-bills", json={**bill, "content_type": "text/plain"},
                  headers=store).status_code == 422
    assert c.post("/api/supplier-bills", json=bill).status_code == 401
