"""Garage Desk's access, end to end (AGENT.md §10 → Roles and groups; Major Task 3):
each company's first administrator, staff joining only after verifying their email,
the ten groups applied through the admin API, and what each role may do and see."""

from __future__ import annotations

import re
from collections.abc import Iterator
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg.rows import dict_row

from agent import garage_groups
from agent.authz import decisions
from agent.authz import schema as authz_schema
from agent.authz.decisions import NotPermitted
from agent.services import parts as p
from agent.services import workshop as w
from agent.services.messaging import _mail
from scripts import authz_grant
from tests.events.conftest import wait_until
from tests.routes.test_authz_routes import _register, _sql

Headers = dict[str, str]


@pytest.fixture
def mail(postgres_url: str) -> Iterator[list[_mail.Email]]:
    with psycopg.connect(postgres_url) as conn:
        conn.execute("TRUNCATE email_verifications")
        conn.execute("TRUNCATE supplier_payments, supplier_bill_lines, supplier_bills, "
                     "bill_documents, cashups, invoice_due_changes, invoice_entries, invoice_lines, invoices, "
                     "invoice_counters, customer_messages, purchase_order_lines, purchase_orders, "
                     "part_requests, stock_items, suppliers, job_time, estimate_photos, estimate_labour, "
                     "job_planned_labour, job_lines, estimates, jobs, bookings, vehicles, customers, "
                     "labour_rates, labour_operations, garages")
    sent: list[_mail.Email] = []
    _mail.install_transport(sent.append)
    yield sent
    _mail.install_transport(None)


def _company_admin(client: TestClient, url: str, email: str, company: str) -> Headers:
    _, headers = _register(client, email)
    with psycopg.connect(url, row_factory=dict_row) as conn:
        authz_grant.grant(conn, email, group_name="tenant_admins", patterns=("*",),
                          tenant_name=company)
    assert wait_until(lambda: client.get("/api/admin/groups", headers=headers).status_code == 200)
    return headers


def _tenant(url: str, email: str) -> Any:
    rows = _sql(url, "SELECT p.tenant_id FROM principals p JOIN users u ON u.id = p.id "
                     "WHERE u.email = %s", email)
    return rows[0]["tenant_id"]


def _join(client: TestClient, admin: Headers, mail: list[_mail.Email], email: str) -> Headers:
    """Invite → register → verify by email → sign in again, as a new member of staff."""
    assert client.post("/api/admin/invitations", json={"email": email},
                       headers=admin).status_code == 201
    _, headers = _register(client, email)
    assert client.post("/api/me/verify-email", headers=headers).status_code == 200
    token = re.search(r"token=([\w-]+)", mail[-1].body).group(1)  # type: ignore[union-attr]
    assert client.post("/api/verify-email", json={"token": token}).status_code == 200
    login = client.post("/api/login", json={"email": email, "password": "pass1234"})
    return {"Authorization": f"Bearer {login.json()['token']}"}


def test_staff_join_only_after_verifying_their_email(
        per_user_client: TestClient, postgres_url: str, mail: list[_mail.Email]) -> None:
    admin = _company_admin(per_user_client, postgres_url, "ceo@nissan.example", "Nissan")
    per_user_client.post("/api/admin/invitations", json={"email": "nimal@nissan.example"},
                         headers=admin)
    _, nimal = _register(per_user_client, "nimal@nissan.example")
    assert _tenant(postgres_url, "nimal@nissan.example") is None  # invited, not yet verified

    assert per_user_client.post("/api/me/verify-email", headers=nimal).json() == {
        "sent_to": "nimal@nissan.example"}
    link = re.search(r"token=([\w-]+)", mail[0].body)
    assert link is not None and mail[0].subject.startswith("Confirm your email")
    assert per_user_client.post("/api/verify-email", json={"token": "wrong"}).status_code == 400
    assert per_user_client.post("/api/verify-email", json={"token": link.group(1)}).status_code == 200
    assert per_user_client.post("/api/verify-email", json={"token": link.group(1)}).status_code == 400

    per_user_client.post("/api/login", json={"email": "nimal@nissan.example", "password": "pass1234"})
    assert _tenant(postgres_url, "nimal@nissan.example") == _tenant(postgres_url, "ceo@nissan.example")


def test_nobody_uninvited_joins_and_companies_stay_apart(
        per_user_client: TestClient, postgres_url: str, mail: list[_mail.Email]) -> None:
    nissan = _company_admin(per_user_client, postgres_url, "ceo@nissan.example", "Nissan")
    _company_admin(per_user_client, postgres_url, "owner@mitsubishi.example", "Mitsubishi")
    _join(per_user_client, nissan, mail, "ravi@nissan.example")
    _, stranger = _register(per_user_client, "stranger@example.com")
    per_user_client.post("/api/me/verify-email", headers=stranger)
    token = re.search(r"token=([\w-]+)", mail[-1].body).group(1)  # type: ignore[union-attr]
    per_user_client.post("/api/verify-email", json={"token": token})
    per_user_client.post("/api/login", json={"email": "stranger@example.com", "password": "pass1234"})
    assert _tenant(postgres_url, "stranger@example.com") is None  # verified, but never invited
    assert _tenant(postgres_url, "ravi@nissan.example") != _tenant(postgres_url,
                                                                  "owner@mitsubishi.example")


def test_the_groups_are_applied_once_and_idempotently(
        per_user_client: TestClient, postgres_url: str, mail: list[_mail.Email]) -> None:
    admin = _company_admin(per_user_client, postgres_url, "ceo@nissan.example", "Nissan")
    first = garage_groups.apply(per_user_client, admin)
    assert set(first) == {g.name for g in garage_groups.GROUPS}
    assert first["mechanics"] == {"granted": 14, "restrictions_added": 2}  # 14: the Assistant panel (Decision 105)
    second = garage_groups.apply(per_user_client, admin)
    assert all(r == {"granted": 0, "restrictions_added": 0} for r in second.values())
    names = [g["name"] for g in per_user_client.get("/api/admin/groups", headers=admin).json()["items"]]
    assert sorted(names) == sorted(g.name for g in garage_groups.GROUPS)


def _member(client: TestClient, url: str, admin: Headers, mail: list[_mail.Email],
            email: str, group: str) -> Any:
    _join(client, admin, mail, email)
    user = _sql(url, "SELECT id FROM users WHERE email = %s", email)[0]["id"]
    gid = next(g["id"] for g in client.get("/api/admin/groups", headers=admin).json()["items"]
               if g["name"] == group)
    assert client.put(f"/api/admin/groups/{gid}/members/{user}", headers=admin).status_code == 204
    with psycopg.connect(url, row_factory=dict_row) as conn:
        principal = authz_schema.load_principal(conn, str(user))
        assert principal is not None
        return principal.with_permissions(decisions.resolve(conn, principal))


def test_each_role_can_do_its_work_and_no_more(
        per_user_client: TestClient, postgres_url: str, mail: list[_mail.Email]) -> None:
    admin = _company_admin(per_user_client, postgres_url, "ceo@nissan.example", "Nissan")
    garage_groups.apply(per_user_client, admin)
    tenant = _tenant(postgres_url, "ceo@nissan.example")
    _sql(postgres_url, "INSERT INTO garages VALUES (%s, 'colombo', 'Colombo')", tenant)
    advisor = _member(per_user_client, postgres_url, admin, mail, "a@nissan.example", "advisors")
    mechanic = _member(per_user_client, postgres_url, admin, mail, "m@nissan.example", "mechanics")
    store = _member(per_user_client, postgres_url, admin, mail, "s@nissan.example", "storekeepers")
    support = _member(per_user_client, postgres_url, admin, mail, "v@nissan.example", "vendor_support")

    customer = w.create_customer(advisor, "Nimal", phone="077", garage="colombo")
    vehicle = w.add_vehicle(advisor, customer["id"], "CAB-1", "Nissan", "Navara")
    job = w.check_in(advisor, vehicle["id"])
    pads = p.add_stock_item(store, p.StockItemSpec("BP-1", "Pads", 6500, 9800, garage="colombo"))
    w.assign_job(advisor, job["id"], "Kamal")
    extra = w.raise_supplementary(mechanic, job["id"], "Worn pads")
    w.price_estimate(advisor, extra["id"], 9800)

    with pytest.raises(NotPermitted):
        w.price_estimate(mechanic, extra["id"], 1)          # mechanics never price
    with pytest.raises(NotPermitted):
        w.apply_large_discount(advisor, extra["id"], 15)    # advisors: up to 10% only
    with pytest.raises(NotPermitted):
        p.add_supplier(advisor, "Anyone")                   # suppliers are the storekeeper's
    with pytest.raises(NotPermitted):
        w.create_customer(support, "Nope", garage="colombo")  # support only reads

    assert "amount" not in w.list_estimates(mechanic, job["id"])[0]   # no money for mechanics
    assert {"cost_price", "sell_price"}.isdisjoint(p.list_stock(mechanic)["items"][0])
    assert "cost_price" not in p.list_stock(advisor)["items"][0] and p.list_stock(advisor)["items"][0]["sell_price"]
    assert p.list_stock(store)["items"][0]["cost_price"] == 6500
    assert w.get_job(support, job["id"])["id"] == job["id"]          # support reads everything
    assert pads["id"]


def test_the_labour_list_is_kept_by_service_management_and_read_by_the_workshop(
        per_user_client: TestClient, postgres_url: str, mail: list[_mail.Email]) -> None:
    admin = _company_admin(per_user_client, postgres_url, "ceo@nissan.example", "Nissan")
    garage_groups.apply(per_user_client, admin)
    _sql(postgres_url, "INSERT INTO garages VALUES (%s, 'colombo', 'Colombo')",
         _tenant(postgres_url, "ceo@nissan.example"))
    manager = _member(per_user_client, postgres_url, admin, mail, "sm@nissan.example", "company_managers")
    advisor = _member(per_user_client, postgres_url, admin, mail, "a@nissan.example", "advisors")
    mechanic = _member(per_user_client, postgres_url, admin, mail, "m@nissan.example", "mechanics")

    w.save_labour_operation(manager, "BRK-01", "Replace front brake pads", 1.0)
    w.set_labour_rate(manager, "colombo", 4500)
    customer = w.create_customer(advisor, "Nimal", phone="077", garage="colombo")
    job = w.check_in(advisor, w.add_vehicle(advisor, customer["id"], "CAB-1", "Nissan", "Navara")["id"])
    w.plan_labour(advisor, job["id"], ["BRK-01"])
    extra = w.raise_supplementary(mechanic, job["id"], "Worn pads")
    assert w.price_estimate(advisor, extra["id"], 5300, ["BRK-01"])["amount"] == 9800

    with pytest.raises(NotPermitted):
        w.save_labour_operation(advisor, "X-1", "Anything", 1)   # the list is service management's
    with pytest.raises(NotPermitted):
        w.set_labour_rate(advisor, "colombo", 1)
    with pytest.raises(NotPermitted):
        w.list_labour_rates(mechanic)                            # no rates for the workshop
    with pytest.raises(NotPermitted):
        w.plan_labour(mechanic, job["id"], [])
    assert [o["code"] for o in w.list_labour(mechanic)["items"]] == ["BRK-01"]
    assert w.list_estimates(mechanic, job["id"])[0]["labour"] == [
        {"code": "BRK-01", "name": "Replace front brake pads", "hours": 1.0}]
    assert w.list_labour_rates(advisor)["items"][0]["rate"] == 4500
