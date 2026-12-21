"""The starting charts imported and every agent seat configured (AGENT.md §3 →
Organization and agents, §10 → Change policy; Major Task 4)."""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg.rows import dict_row

from agent import garage_agents, garage_groups, garage_memory
from agent.seats import memory
from scripts.org_import import administrator, import_chart
from tests.events.conftest import wait_until
from tests.routes.test_authz_routes import _sql
from tests.routes.test_garage_access import _company_admin, _join, mail  # noqa: F401 — fixture

Headers = dict[str, str]


@pytest.fixture
def nissan(per_user_client: TestClient, per_user_settings: Any, postgres_url: str,
           mail: Any) -> Iterator[tuple[TestClient, Headers]]:  # noqa: F811
    admin = _company_admin(per_user_client, postgres_url, "ceo@nissan.example", "Nissan")
    garage_groups.apply(per_user_client, admin)
    _import(per_user_client, postgres_url, "ceo@nissan.example", "garagedesk_nissan")
    yield per_user_client, admin


def _import(client: TestClient, url: str, email: str, template: str) -> None:
    """``make org-import``, in the test app's own process — as Cradle's tests do."""
    with psycopg.connect(url, row_factory=dict_row) as conn:
        admin = administrator(conn, client.app.state.principals, email)  # type: ignore[attr-defined]
    report = import_chart(admin, template)
    assert report.imported and not report.missing_groups


def _by_key(client: TestClient, headers: Headers) -> dict[str, Any]:
    chart = client.get("/api/org/chart", headers=headers).json()
    return {p["template_ref"].split(":", 1)[1]: p for p in chart if p.get("template_ref")}


def test_the_nissan_chart_is_imported_with_its_groups(nissan: tuple[TestClient, Headers]) -> None:
    client, admin = nissan
    seats = _by_key(client, admin)
    # 26 from the template, and Cradle's Screen Assistant, opened beneath the marked System Administrator
    assert len(seats) == 26 + 1 and sum(p["seat_type"] == "agent" for p in seats.values()) == 7 + 1
    assert seats["screen_assistant"]["reports_to"] == seats["nissan_system_admin"]["id"]
    assert seats["nissan_operations_watch"]["layer"] == "system"
    assert seats["nissan_colombo_parts"]["layer"] == "business"
    assert seats["nissan_colombo_parts"]["reports_to"] == seats["nissan_colombo_storekeeper"]["id"]
    advisors = next(g for g in client.get("/api/admin/groups", headers=admin).json()["items"]
                    if g["name"] == "advisors")
    assert advisors["members"] == 4  # two advisors in each garage


def test_every_agent_seat_is_configured_once(nissan: tuple[TestClient, Headers]) -> None:
    client, admin = nissan
    # a new company: no garage yet, so nothing can name one (Decision 86, found writing the manual)
    refused = client.post("/api/customers", headers=admin, json={"name": "Ruwan Fernando", "garage": "colombo"})
    assert refused.status_code == 422 and "not one of your company's garages" in refused.json()["detail"]
    report = garage_agents.apply(client, admin)
    assert report["garages"] == ["colombo", "jaffna"]
    assert [g["name"] for g in client.get("/api/me/company", headers=admin).json()["garages"]] == [
        "Colombo", "Jaffna"]
    assert client.post("/api/customers", headers=admin, json={
        "name": "Ruwan Fernando", "garage": "colombo"}).status_code == 201
    assert len(report["seats"]) == 7
    assert report["garage_restrictions"] == 14 * len(garage_agents.GARAGE_RESOURCES)
    again = garage_agents.apply(client, admin)
    assert again["garage_restrictions"] == 0

    seats = _by_key(client, admin)
    parts = client.get(f"/api/org/agents/{seats['nissan_colombo_parts']['id']}", headers=admin).json()
    assert {"purchase_order:draft", "purchase_order:send", "supplier_bill:record"} <= set(parts["delegated"])
    parts_spec = next(a for a in garage_agents.AGENTS if a.suffix == "_parts")
    assert parts["description"] == parts_spec.job and "then send it" in parts["description"]
    assert [(b["metric"], b["period"], b["cap"]) for b in parts["budgets"]] == [("calls", "day", 200)]
    assert sorted(s["event_key"] for s in parts["subscriptions"]) == [
        "job.request_parts.succeeded", "supplier_bill.upload.succeeded"]
    schedules = client.get(f"/api/org/agents/{seats['nissan_colombo_parts']['id']}/schedules",
                           headers=admin).json()["items"]
    assert len(schedules) == 1 and schedules[0]["rrule"].startswith("FREQ=DAILY;BYHOUR=17")

    watch = client.get(f"/api/org/agents/{seats['nissan_operations_watch']['id']}", headers=admin).json()
    assert watch["budgets"][0]["cap"] == 50 and "inbox:ask" in watch["delegated"]
    assert len(client.get(f"/api/org/agents/{seats['nissan_customer_comms']['id']}/schedules",
                          headers=admin).json()["items"]) == 0


def test_reapplying_restores_the_recorded_job_description(
        nissan: tuple[TestClient, Headers]) -> None:
    client, admin = nissan
    garage_agents.apply(client, admin)
    intake = _by_key(client, admin)["nissan_intake"]["id"]
    assert client.put(f"/api/org/agents/{intake}/description", headers=admin,
                      json={"description": "Draft job cards."}).status_code < 300
    assert client.get(f"/api/org/agents/{intake}", headers=admin).json()["description"] == \
        "Draft job cards."
    garage_agents.apply(client, admin)
    spec = next(a for a in garage_agents.AGENTS if a.suffix == "_intake")
    assert client.get(f"/api/org/agents/{intake}", headers=admin).json()["description"] == spec.job



def test_every_agent_seat_gets_its_approved_memory_and_keeps_a_managers_edit(
        nissan: tuple[TestClient, Headers]) -> None:
    """Decisions 108 and 111: set from garage_memory on a seat with none, the Screen
    Assistant included; a re-run never overwrites what a manager changed in the app."""
    client, admin = nissan
    garage_agents.apply(client, admin)
    seats = _by_key(client, admin)
    for key, position in seats.items():
        if position["seat_type"] != "agent":
            continue
        got = client.get(f"/api/org/agents/{position['id']}", headers=admin).json()["memory"]
        suffix = next((s for s in garage_memory.MEMORY if key.endswith(s)), None)
        expected = (garage_memory.SCREEN_ASSISTANT if key == "screen_assistant"
                    else None if suffix is None else garage_memory.MEMORY[suffix])
        assert got == (expected and memory.cleaned(expected)), key
    intake = seats["nissan_intake"]["id"]
    edited = {"remember": "- Only repeat complaints."}
    assert client.put(f"/api/org/agents/{intake}/memory", headers=admin,
                      json=edited).status_code < 300
    garage_agents.apply(client, admin)
    assert client.get(f"/api/org/agents/{intake}", headers=admin).json()["memory"] ==         memory.cleaned(edited)


def test_the_garage_boundary_binds_to_the_garage_seats(nissan: tuple[TestClient, Headers]) -> None:
    client, admin = nissan
    garage_agents.apply(client, admin)
    seats = _by_key(client, admin)
    jaffna = client.get(f"/api/admin/principals/{seats['nissan_jaffna_advisor_1']['id']}",
                        headers=admin).json()
    predicates = {r["resource"]: r["row_predicate"] for r in jaffna["restrictions"]}
    assert predicates["job"] == {"field": "garage", "op": "eq", "value": "jaffna"}
    assert set(predicates) == set(garage_agents.GARAGE_RESOURCES)
    head_office = client.get(f"/api/admin/principals/{seats['nissan_service_manager']['id']}",
                             headers=admin).json()
    assert head_office["restrictions"] == []


def test_the_mitsubishi_chart_is_its_own(per_user_client: TestClient, per_user_settings: Any,
                                          postgres_url: str, mail: Any) -> None:  # noqa: F811
    admin = _company_admin(per_user_client, postgres_url, "owner@mitsubishi.example", "Mitsubishi")
    garage_groups.apply(per_user_client, admin)
    _import(per_user_client, postgres_url, "owner@mitsubishi.example", "garagedesk_mitsubishi")
    report = garage_agents.apply(per_user_client, admin)
    assert len(report["seats"]) == 6 and report["garage_restrictions"] == 0
    assert report["garages"] == ["main"]
    seats = _by_key(per_user_client, admin)
    assert all(p["reports_to"] == seats["mitsubishi_owner"]["id"]
               for k, p in seats.items() if p["seat_type"] == "agent")


def _priya_and_nadeesha(client: TestClient, admin: Headers, url: str,
                        mail: Any) -> tuple[dict[str, Any], Headers, str]:  # noqa: F811
    """Each garage seat filtered to its garage, as in a live company; Priya the
    Colombo garage manager; Nadeesha joined, holding nothing."""
    garage_agents.apply(client, admin)
    seats = _by_key(client, admin)
    priya = _join(client, admin, mail, "priya@nissan.example")
    _join(client, admin, mail, "nadeesha@nissan.example")
    ids = {r["email"]: str(r["id"]) for r in _sql(
        url, "SELECT id, email FROM users WHERE email LIKE '%%@nissan.example'")}
    assert client.put(f"/api/org/positions/{seats['nissan_colombo_garage_manager']['id']}/holders/"
                      f"{ids['priya@nissan.example']}", headers=admin).status_code == 201
    assert wait_until(lambda: "org_holder:find" in client.get(
        "/api/me/entitlements", headers=priya).json()["capabilities"])  # org_holder:* (_ORG_BENEATH)
    return seats, priya, ids["nadeesha@nissan.example"]


def test_a_garage_manager_finds_people_without_seeing_their_groups(
        nissan: tuple[TestClient, Headers], postgres_url: str, mail: Any) -> None:  # noqa: F811
    """F38 (Phase 2, Major Task 3, Decision 89): ``org_holder:find`` lists the
    company's people — email and positions, never groups — and the appointment
    itself stays within the manager's own part of the chart."""
    client, admin = nissan
    seats, priya, nadeesha = _priya_and_nadeesha(client, admin, postgres_url, mail)
    caps = client.get("/api/me/entitlements", headers=priya).json()["capabilities"]
    assert "authz_principal:list" not in caps
    assert client.get("/api/admin/principals", headers=priya).status_code == 403

    everyone = client.get("/api/org/people", headers=priya).json()
    assert {p["email"] for p in everyone["items"]} >= {"priya@nissan.example", "nadeesha@nissan.example"}
    assert all(set(p) == {"id", "email", "positions"} for p in everyone["items"])
    found = client.get("/api/org/people", params={"q": "nadeesha"}, headers=priya).json()["items"]
    assert found == [{"id": nadeesha, "email": "nadeesha@nissan.example", "positions": []}]
    jaffna = client.put(f"/api/org/positions/{seats['nissan_jaffna_advisor_2']['id']}/holders/"
                        f"{nadeesha}", headers=priya)
    assert jaffna.status_code == 403 and "not beneath your seat" in jaffna.text


def test_a_person_with_no_seat_cannot_look_for_people(
        nissan: tuple[TestClient, Headers], postgres_url: str, mail: Any) -> None:  # noqa: F811
    client, admin = nissan
    nadeesha = _join(client, admin, mail, "nadeesha@nissan.example")
    assert client.get("/api/org/people", headers=nadeesha).status_code == 403


def test_a_garage_manager_appoints_in_their_own_garage(
        nissan: tuple[TestClient, Headers], postgres_url: str, mail: Any) -> None:  # noqa: F811
    """F41 (Cradle #81): the Colombo seat's own garage restriction counts, so it is
    within reach of a manager filtered to Colombo."""
    client, admin = nissan
    seats, priya, nadeesha = _priya_and_nadeesha(client, admin, postgres_url, mail)
    colombo = client.put(f"/api/org/positions/{seats['nissan_colombo_advisor_2']['id']}/holders/"
                         f"{nadeesha}", headers=priya)
    assert colombo.status_code == 201, colombo.text
    again = client.get("/api/org/people", params={"q": "nadeesha"}, headers=priya).json()["items"]
    assert again[0]["positions"] == [seats["nissan_colombo_advisor_2"]["title"]]


def test_a_seat_added_in_a_garage_starts_filtered_to_that_garage(
        nissan: tuple[TestClient, Headers], postgres_url: str, mail: Any) -> None:  # noqa: F811
    """H4 (Cradle #82): a position Priya opens beneath her Colombo seat copies its
    garage restriction, so it sees Colombo only and she may appoint to it."""
    client, admin = nissan
    seats, priya, nadeesha = _priya_and_nadeesha(client, admin, postgres_url, mail)
    created = client.post("/api/org/positions", headers=priya, json={
        "title": "Receptionist — Colombo", "reports_to": seats["nissan_colombo_garage_manager"]["id"]})
    assert created.status_code == 201, created.text
    assert created.json()["restrictions"] == len(garage_agents.GARAGE_RESOURCES)
    seat = client.get(f"/api/admin/principals/{created.json()['id']}", headers=admin).json()
    assert {r["resource"]: r["row_predicate"] for r in seat["restrictions"]} == {
        resource: {"field": "garage", "op": "eq", "value": "colombo"}
        for resource in garage_agents.GARAGE_RESOURCES}
    appointed = client.put(f"/api/org/positions/{created.json()['id']}/holders/{nadeesha}",
                           headers=priya)
    assert appointed.status_code == 201, appointed.text


def test_a_practice_company_gets_the_garages_of_its_chart(
        per_user_client: TestClient, per_user_settings: Any, postgres_url: str,
        mail: Any) -> None:  # noqa: F811
    """Decision 91: garages follow the chart's template, not the company's name, so a
    learner's practice company "Nissan · ravi" gets Colombo and Jaffna."""
    admin = _company_admin(per_user_client, postgres_url, "ceo.ravi@nissan.example", "Nissan · ravi")
    garage_groups.apply(per_user_client, admin)
    _import(per_user_client, postgres_url, "ceo.ravi@nissan.example", "garagedesk_nissan")
    report = garage_agents.apply(per_user_client, admin)
    assert report["garages"] == ["colombo", "jaffna"]
    assert per_user_client.get("/api/me/company", headers=admin).json()["company"] == "Nissan · ravi"
    assert garage_agents.chart_template(per_user_client.get("/api/org/chart", headers=admin).json()) \
        == "garagedesk_nissan"


def test_a_chart_built_by_hand_has_no_garages_to_define() -> None:
    assert garage_agents.chart_template([{"reports_to": None, "seat_type": "human",
                                          "template_ref": None}]) is None
    assert garage_agents.chart_template([]) is None
