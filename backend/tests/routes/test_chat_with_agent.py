"""Chatting with one of your agent seats — POST /api/chat/stream with agent_seat_id.

Real app, database and permission cache; the chat handler is the day-zero
EchoHandler (no LLM key in tests), which names the seat it was handed — so these
tests prove the route resolves the seat through ``org_agent:chat`` and passes it
on, and refuses before the stream starts when it may not.
"""

from __future__ import annotations

import uuid
from typing import Any

from fastapi.testclient import TestClient

from tests.routes.test_agent_seat_routes import _agent
from tests.routes.test_authz_routes import _register, _sql


def _chat(c: TestClient, auth: dict[str, str], seat: str | None) -> Any:
    body: dict[str, Any] = {"content": "hello"}
    if seat is not None:
        body["agent_seat_id"] = seat
    return c.post("/api/chat/stream", json=body, headers=auth)


def test_a_person_chats_with_their_own_agent_seat(
    per_user_client: TestClient, org: dict[str, Any],
) -> None:
    c, alice = per_user_client, org["people"]["alice"]
    seat = _agent(c, alice, "AP Matching")
    response = _chat(c, alice, seat["id"])
    assert response.status_code == 200
    assert "AP Matching] You said" in response.text  # the seat reached the handler
    assert '"type": "complete"' in response.text


def test_without_a_seat_the_chat_is_the_persons_own(
    per_user_client: TestClient, org: dict[str, Any],
) -> None:
    response = _chat(per_user_client, org["people"]["alice"], None)
    assert response.status_code == 200
    assert "AP Matching" not in response.text


def test_another_persons_agent_seat_is_refused_before_the_stream(
    per_user_client: TestClient, org: dict[str, Any],
) -> None:
    c = per_user_client
    seat = _agent(c, org["people"]["alice"], "AP Matching")
    response = _chat(c, org["people"]["bob"], seat["id"])
    assert response.status_code == 403
    assert "do not manage" in response.json()["detail"]


def test_an_unknown_seat_is_not_found(per_user_client: TestClient,
                                      org: dict[str, Any]) -> None:
    response = _chat(per_user_client, org["people"]["alice"], str(uuid.uuid4()))
    assert response.status_code == 404


def test_chatting_with_an_agent_needs_org_agent_chat(per_user_client: TestClient,
                                                     org: dict[str, Any]) -> None:
    c = per_user_client
    seat = _agent(c, org["people"]["alice"], "AP Matching")
    _, outsider = _register(c, f"outsider-{uuid.uuid4().hex[:6]}@example.com")
    response = _chat(c, outsider, seat["id"])
    assert response.status_code == 403
    assert response.json()["detail"] == "not permitted"


def test_a_vacant_agent_seat_cannot_be_talked_to(
    per_user_client: TestClient, org: dict[str, Any], postgres_url: str,
) -> None:
    c, alice = per_user_client, org["people"]["alice"]
    seat = _agent(c, alice, "AP Matching")
    _sql(postgres_url, "UPDATE position_holders SET until = now() "
                       "WHERE position_id = %s AND until IS NULL", seat["id"])
    response = _chat(c, alice, seat["id"])
    assert response.status_code == 409
    assert response.json()["code"] == "seat_vacant"
