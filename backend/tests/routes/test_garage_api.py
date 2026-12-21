"""The garage's REST layer, end to end over HTTP (AGENT.md §5, §8; Major Task 6.1).

The routes are thin adapters, so these tests drive each area once through HTTP and
check the refusal mapping; the rules themselves are tested on the services.
"""

from __future__ import annotations

import base64
import io
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient

from agent import bill_reader, garage_day, garage_groups, reply_classifier
from tests.events.conftest import wait_until
from tests.routes.test_authz_routes import _sql
from tests.routes.test_garage_access import (  # noqa: F401 — mail is a fixture
    Headers,
    _company_admin,
    _join,
    _tenant,
    mail,
)


@pytest.fixture
def shop(per_user_client: TestClient, postgres_url: str,
         mail: list[Any]) -> Iterator[tuple[TestClient, Headers]]:  # noqa: F811
    """Nissan's administrator (who holds everything) and a Colombo garage."""
    admin = _company_admin(per_user_client, postgres_url, "ceo@nissan.example", "Nissan")
    with psycopg.connect(postgres_url) as conn:
        conn.execute("INSERT INTO garages VALUES (%s, 'colombo', 'Colombo')",
                     (_tenant(postgres_url, "ceo@nissan.example"),))
    yield per_user_client, admin


def _ok(response: Any, status: int = 200) -> Any:
    assert response.status_code == status, response.text
    return response.json()


def _job(c: TestClient, h: Headers) -> tuple[dict[str, Any], dict[str, Any]]:
    customer = _ok(c.post("/api/customers", headers=h, json={
        "name": "Nimal Perera", "phone": "0771234567", "email": "nimal@example.com",
        "garage": "colombo"}), 201)
    vehicle = _ok(c.post(f"/api/customers/{customer['id']}/vehicles", headers=h, json={
        "registration": "CAB-4521", "make": "Nissan", "model": "X-Trail"}), 201)
    job = _ok(c.post("/api/jobs", headers=h, json={"vehicle_id": vehicle["id"],
                                                    "complaint": "brakes"}), 201)
    return customer, job


def test_a_job_runs_from_check_in_to_closed(shop: tuple[TestClient, Headers]) -> None:
    c, h = shop
    customer, job = _job(c, h)
    assert [x["id"] for x in _ok(c.get("/api/customers?q=CAB-45", headers=h))["items"]] == [customer["id"]]
    _ok(c.patch(f"/api/customers/{customer['id']}", headers=h, json={"address": "Colombo 7"}))
    _ok(c.patch(f"/api/vehicles/{job['vehicle_id']}/service", headers=h, json={"mileage_km": 84210}))
    assert _ok(c.get(f"/api/vehicles/{job['vehicle_id']}", headers=h))["registration"] == "CAB-4521"
    _ok(c.post("/api/bookings", headers=h, json={"vehicle_id": job["vehicle_id"],
                                                 "due_at": f"{garage_day.today()}T16:00:00"}), 201)
    assert len(_ok(c.get("/api/bookings", headers=h))["items"]) == 1

    jid = job["id"]
    _ok(c.post(f"/api/jobs/{jid}/estimates", headers=h,
               json={"description": "Brake pads", "amount": 19300}), 201)
    _ok(c.put(f"/api/jobs/{jid}/draft", headers=h, json={"notes": "Pads worn"}))
    _ok(c.put(f"/api/jobs/{jid}/mechanic", headers=h, json={"mechanic": "Kamal"}))
    extra = _ok(c.post(f"/api/jobs/{jid}/findings", headers=h,
                       json={"description": "Wiper motor"}), 201)
    _ok(c.put(f"/api/estimates/{extra['id']}/price", headers=h, json={"amount": 18500}))
    _ok(c.put(f"/api/estimates/{extra['id']}/discount", headers=h, json={"percent": 5}))
    _ok(c.post(f"/api/estimates/{extra['id']}/decision", headers=h, json={"approved": True}))
    assert _ok(c.get(f"/api/estimates/{extra['id']}", headers=h))["customer_id"] == customer["id"]
    assert len(_ok(c.get(f"/api/jobs/{jid}/estimates", headers=h))) == 2
    _ok(c.post(f"/api/jobs/{jid}/work", headers=h, json={"description": "Fitted pads"}), 201)
    _ok(c.post(f"/api/jobs/{jid}/complete", headers=h))
    assert _ok(c.get(f"/api/jobs/{jid}", headers=h))["status"] == "completed"

    invoice = _ok(c.post(f"/api/jobs/{jid}/invoice", headers=h), 201)
    yesterday = str(garage_day.today() - timedelta(days=1))
    moved = _ok(c.put(f"/api/invoices/{invoice['id']}/due", headers=h,
                      json={"due_on": yesterday, "reason": "terms broken"}))
    assert moved["due_on"] == yesterday and moved["due_changes"][0]["reason"] == "terms broken"
    assert c.put(f"/api/invoices/{invoice['id']}/due", headers=h,
                 json={"due_on": yesterday, "reason": ""}).status_code == 422
    _ok(c.post(f"/api/invoices/{invoice['id']}/payments", headers=h,
               json={"amount": invoice["total"], "method": "cash"}), 201)
    assert _ok(c.get(f"/api/invoices/{invoice["id"]}", headers=h))["owed"] == 0
    assert _ok(c.get("/api/invoices?which=all", headers=h))["items"]
    pdf = c.get(f"/api/documents/invoice/{invoice['id']}", headers=h)
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")
    _ok(c.post(f"/api/jobs/{jid}/close", headers=h))
    assert [j["id"] for j in _ok(c.get("/api/jobs?status=closed", headers=h))["items"]] == [jid]

    _ok(c.post("/api/cashups", headers=h, json={"day": str(garage_day.today()),
                                                "counted_cash": invoice["total"],
                                                "garage": "colombo"}), 201)
    assert len(_ok(c.get("/api/cashups", headers=h))["items"]) == 1
    assert _ok(c.get("/api/reports/garage-summary", headers=h))
    csv = c.get("/api/reports/jobs/csv", headers=h)
    assert csv.status_code == 200 and csv.headers["content-type"].startswith("text/csv")


def test_parts_bills_and_customer_messages(shop: tuple[TestClient, Headers],
                                           mail: list[Any]) -> None:  # noqa: F811
    c, h = shop
    customer, job = _job(c, h)
    supplier = _ok(c.post("/api/suppliers", headers=h, json={
        "name": "Colombo Auto Parts Ltd", "email": "orders@cap.example"}), 201)
    assert len(_ok(c.get("/api/suppliers", headers=h))["items"]) == 1
    pads = _ok(c.post("/api/stock", headers=h, json={
        "part_no": "BP-100", "name": "Front brake pads", "cost_price": 6500,
        "sell_price": 9800, "garage": "colombo"}), 201)
    _ok(c.put(f"/api/stock/{pads['id']}/reorder", headers=h, json={"reorder_level": 4}))
    assert [s["id"] for s in _ok(c.get("/api/stock?low_only=true", headers=h))["items"]] == [pads["id"]]
    want = _ok(c.post(f"/api/jobs/{job['id']}/parts", headers=h,
                      json={"stock_item_id": pads["id"]}), 201)
    assert c.post(f"/api/part-requests/{want['id']}/reserve", headers=h).status_code == 403
    po = _ok(c.post("/api/purchase-orders", headers=h, json={"supplier_id": supplier["id"], "lines": [
        {"stock_item_id": pads["id"], "quantity": 4, "part_request_id": want["id"]}]}), 201)
    _ok(c.post(f"/api/purchase-orders/{po['id']}/send", headers=h))
    assert mail[-1].to == "orders@cap.example"
    _ok(c.post(f"/api/purchase-orders/{po['id']}/receive", headers=h))
    assert _ok(c.get(f"/api/purchase-orders/{po['id']}", headers=h))["status"] == "received"
    assert _ok(c.get("/api/purchase-orders?status=received", headers=h))["items"]
    assert _ok(c.get(f"/api/part-requests?status=reserved&job_id={job['id']}", headers=h))["items"]

    bill_reader.install(lambda pages: {"supplier_name": "Colombo Auto Parts Ltd",
                                       "bill_number": "CAP-1", "total": 26000,
                                       "lines": [{"description": "Pads", "amount": 26000}]})
    try:
        doc = _ok(c.post("/api/supplier-bills", headers=h, json={
            "filename": "b.png", "content_type": "image/png",
            "content_base64": base64.b64encode(_png()).decode(), "garage": "colombo"}), 201)
        _ok(c.post(f"/api/bill-documents/{doc['id']}/read", headers=h))
        bill = _ok(c.post(f"/api/bill-documents/{doc['id']}/record", headers=h,
                          json={"purchase_order_id": po["id"]}), 201)
    finally:
        bill_reader.install(None)
    assert [b["id"] for b in _ok(c.get("/api/supplier-bills", headers=h))["items"]] == [bill["id"]]
    _ok(c.post(f"/api/supplier-bills/{bill['id']}/payments", headers=h,
               json={"amount": 26000, "method": "bank"}), 201)
    # a person types a bill in, with no upload behind it (Decision 85)
    typed = _ok(c.post("/api/supplier-bills/entered", headers=h, json={
        "purchase_order_id": po["id"], "bill_number": "CAP-2", "bill_date": "2026-10-12", "total": 26000,
        "lines": [{"description": "Pads", "quantity": 4, "amount": 26000}]}), 201)
    assert (typed["bill_number"], typed["document_id"]) == ("CAP-2", None)
    refused = c.post("/api/supplier-bills/entered", headers=h, json={
        "purchase_order_id": po["id"], "bill_number": "CAP-3", "total": 99000,
        "lines": [{"description": "Pads", "amount": 26000}]})
    assert refused.status_code == 403 and "does not reconcile" in refused.json()["detail"]

    _ok(c.post(f"/api/customers/{customer['id']}/sms", headers=h,
               json={"body": "Your car is in", "job_id": job["id"]}), 201)
    _ok(c.post(f"/api/customers/{customer['id']}/email", headers=h,
               json={"subject": "Hello", "body": "Your car is in"}), 201)
    reply = _ok(c.post("/api/sms/inbound", headers=h, json={"phone": "0771234567",
                                                            "body": "YES"}), 201)
    reply_classifier.install(lambda text: "yes")
    try:
        assert _ok(c.post(f"/api/messages/{reply['id']}/classify", headers=h))
    finally:
        reply_classifier.install(None)
    assert len(_ok(c.get(f"/api/messages?customer_id={customer['id']}", headers=h))["items"]) == 3


def test_refusals_come_back_as_their_status(shop: tuple[TestClient, Headers], postgres_url: str,
                                            mail: list[Any]) -> None:  # noqa: F811
    c, admin = shop
    garage_groups.apply(c, admin)
    _, job = _job(c, admin)
    mechanic = _join(c, admin, mail, "m@nissan.example")
    user = _sql(postgres_url, "SELECT id FROM users WHERE email = %s", "m@nissan.example")[0]["id"]
    gid = next(g["id"] for g in c.get("/api/admin/groups", headers=admin).json()["items"]
               if g["name"] == "mechanics")
    c.put(f"/api/admin/groups/{gid}/members/{user}", headers=admin)
    assert wait_until(lambda: c.get(f"/api/jobs/{job['id']}", headers=mechanic).status_code == 200)

    finding = _ok(c.post(f"/api/jobs/{job['id']}/findings", headers=mechanic,
                         json={"description": "Worn belt"}), 201)
    refused = c.put(f"/api/estimates/{finding['id']}/price", headers=mechanic, json={"amount": 1})
    assert refused.status_code == 403 and refused.json()["capability"] == "estimate:price"
    assert c.get("/api/jobs/00000000-0000-0000-0000-000000000000", headers=admin).status_code == 404
    assert c.post("/api/customers", headers=admin, json={"name": ""}).status_code == 422
    assert c.get("/api/jobs").status_code == 401


def _png() -> bytes:
    from PIL import Image

    buffer = io.BytesIO()
    Image.new("RGB", (40, 20), "white").save(buffer, format="PNG")
    return buffer.getvalue()


def test_time_photos_and_the_cash_count_over_http(shop: tuple[TestClient, Headers]) -> None:
    c, h = shop
    _, job = _job(c, h)
    _ok(c.post(f"/api/jobs/{job['id']}/clock-on", headers=h), 201)
    assert c.post(f"/api/jobs/{job['id']}/clock-on", headers=h).status_code == 403
    _ok(c.post(f"/api/jobs/{job['id']}/clock-off", headers=h))
    assert _ok(c.get(f"/api/jobs/{job['id']}", headers=h))["clocked_minutes"] == 0

    finding = _ok(c.post(f"/api/jobs/{job['id']}/findings", headers=h,
                         json={"description": "Seized wiper motor"}), 201)
    photo = _ok(c.post(f"/api/estimates/{finding['id']}/photos", headers=h, json={
        "content_type": "image/png", "content_base64": base64.b64encode(_png()).decode()}), 201)
    shown = c.get(f"/api/photos/{photo['id']}", headers=h)
    assert shown.status_code == 200 and shown.headers["content-type"] == "image/png"

    refused = c.post("/api/cashups", headers=h, json={"day": str(garage_day.today()), "garage": "colombo",
                                                       "notes": {"1000": 2}})
    assert refused.status_code == 422 and "give a reason" in refused.json()["detail"]
    day = _ok(c.post("/api/cashups", headers=h, json={
        "day": str(garage_day.today()), "garage": "colombo", "notes": {"1000": 2},
        "reason": "float left in the drawer"}), 201)
    assert (day["counted_cash"], day["difference_reason"]) == (2000.0, "float left in the drawer")


def test_my_company_a_jobs_advisor_and_promise_and_bills_waiting(shop: tuple[TestClient, Headers]) -> None:
    """Decision 82: the top bar's company name, the job board's advisor and promise, and
    uploaded bills waiting to be recorded with their stored file."""
    from PIL import Image

    c, h = shop
    assert _ok(c.get("/api/me/company", headers=h)) == {
        "company": "Nissan", "garages": [{"garage": "colombo", "name": "Colombo"}]}

    _, job = _job(c, h)
    assert job["advisor"] == "ceo@nissan.example" and job["promised_at"] is None
    promised = _ok(c.put(f"/api/jobs/{job['id']}/promise", headers=h, json={"promised_at": "2026-10-11T17:00"}))
    # the same moment, sent out in Colombo time whatever the database session's zone (A1)
    assert promised["promised_at"] == "2026-10-11T17:00:00+05:30"
    assert datetime.fromisoformat(promised["promised_at"]) == datetime(2026, 10, 11, 11, 30, tzinfo=UTC)
    assert c.put(f"/api/jobs/{job['id']}/promise", headers=h, json={"promised_at": "soon"}).status_code == 422

    buffer = io.BytesIO()
    Image.new("RGB", (20, 10), "white").save(buffer, format="PNG")
    document = _ok(c.post("/api/supplier-bills", headers=h, json={
        "filename": "bill.png", "content_type": "image/png", "garage": "colombo",
        "content_base64": base64.b64encode(buffer.getvalue()).decode()}), 201)
    assert [d["id"] for d in _ok(c.get("/api/bill-documents", headers=h))["items"]] == [document["id"]]
    stored = c.get(f"/api/bill-documents/{document['id']}/file", headers=h)
    assert stored.status_code == 200 and stored.headers["content-type"] == "image/png"
    assert stored.content.startswith(b"\x89PNG")


def test_the_labour_list_plans_a_job_and_prices_its_estimate(shop: tuple[TestClient, Headers]) -> None:
    """Decision 97: the list, a garage's rate, a job's planned labour and an estimate
    priced from labour lines plus parts and other, over HTTP."""
    c, h = shop
    _ok(c.put("/api/labour/brk-01", headers=h, json={"name": "Replace front brake pads", "hours": 1}))
    _ok(c.put("/api/labour/DIA-01", headers=h, json={"name": "Diagnostic scan", "hours": 0.5}))
    page = _ok(c.get("/api/labour?limit=1", headers=h))
    assert [o["code"] for o in page["items"]] == ["BRK-01"] and page["next_cursor"]
    assert [o["code"] for o in _ok(c.get("/api/labour?q=scan", headers=h))["items"]] == ["DIA-01"]
    assert c.put("/api/labour/BAD CODE", headers=h, json={"name": "x", "hours": 1}).status_code == 422

    _, job = _job(c, h)
    planned = _ok(c.put(f"/api/jobs/{job['id']}/planned-labour", headers=h, json={"codes": ["BRK-01"]}))
    assert [p["code"] for p in planned["planned_labour"]] == ["BRK-01"]
    assert [p["code"] for p in _ok(c.get(f"/api/jobs/{job['id']}", headers=h))["planned_labour"]] == ["BRK-01"]
    assert c.put(f"/api/jobs/{job['id']}/planned-labour", headers=h,
                 json={"codes": ["NOPE"]}).status_code == 422

    body = {"description": "Front brakes", "amount": 8200, "labour": ["BRK-01", "DIA-01"]}
    assert c.post(f"/api/jobs/{job['id']}/estimates", headers=h, json=body).status_code == 403  # no rate yet
    assert _ok(c.put("/api/labour-rates/colombo", headers=h, json={"rate": 4500}))["rate"] == 4500
    assert _ok(c.get("/api/labour-rates", headers=h))["items"][0]["rate"] == 4500
    estimate = _ok(c.post(f"/api/jobs/{job['id']}/estimates", headers=h, json=body), 201)
    assert estimate["amount"] == 14950 and [line["amount"] for line in estimate["labour"]] == [4500, 2250]
    repriced = _ok(c.put(f"/api/estimates/{estimate['id']}/price", headers=h,
                         json={"amount": 0, "labour": ["DIA-01"]}))
    assert repriced["amount"] == 2250
    assert _ok(c.get(f"/api/jobs/{job['id']}/estimates", headers=h))[0]["labour"][0]["code"] == "DIA-01"
