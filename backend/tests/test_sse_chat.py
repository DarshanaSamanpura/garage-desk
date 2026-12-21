"""SSE /api/chat/stream contract tests — both single and per-user modes."""

from __future__ import annotations

from fastapi.testclient import TestClient


def _parse_sse_events(body: str) -> list[dict]:
    events = []
    for raw_event in body.split("\n\n"):
        for line in raw_event.splitlines():
            if line.startswith("data:"):
                import json

                events.append(json.loads(line[len("data:") :].strip()))
    return events


# ══════════════════════════════════════════════════════════════════
#  Single-fabric variant — no token required
# ══════════════════════════════════════════════════════════════════


def test_single_stream_round_trip(client: TestClient) -> None:
    r = client.post("/api/chat/stream", json={"content": "hello there"})
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/event-stream")
    events = _parse_sse_events(r.text)
    assert events[0]["type"] == "chunk"
    assert "[anon]" in events[0]["content"]
    body = "".join(e["content"] for e in events if e["type"] == "chunk")
    assert "hello there" in body
    assert events[-1]["type"] == "complete"


def test_single_stream_multiple_chunks_then_complete(client: TestClient) -> None:
    r = client.post("/api/chat/stream", json={"content": "ok"})
    events = _parse_sse_events(r.text)
    assert all(e["type"] in ("chunk", "complete") for e in events)
    assert events[-1] == {"type": "complete"}


# ══════════════════════════════════════════════════════════════════
#  Per-user variant — JWT required as `Authorization: Bearer <jwt>`
# ══════════════════════════════════════════════════════════════════


def _register_for_token(c: TestClient) -> tuple[str, str]:
    r = c.post(
        "/api/register",
        json={"email": "sse@example.com", "password": "sse-password"},
    )
    assert r.status_code == 201, r.text
    body = r.json()
    return body["user_id"], body["token"]


def test_per_user_stream_rejects_missing_token(per_user_client: TestClient) -> None:
    r = per_user_client.post("/api/chat/stream", json={"content": "hi"})
    assert r.status_code == 401


def test_per_user_stream_rejects_invalid_token(per_user_client: TestClient) -> None:
    r = per_user_client.post(
        "/api/chat/stream",
        json={"content": "hi"},
        headers={"Authorization": "Bearer not.a.jwt"},
    )
    assert r.status_code == 401


def test_per_user_stream_accepts_valid_token(per_user_client: TestClient) -> None:
    user_id, token = _register_for_token(per_user_client)
    r = per_user_client.post(
        "/api/chat/stream",
        json={"content": "hi"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert r.status_code == 200
    events = _parse_sse_events(r.text)
    assert events[0]["type"] == "chunk"
    # Echo handler tags the response with the user_id
    assert f"[{user_id}]" in events[0]["content"]
