"""SSE chat streaming — POST /api/chat/stream.

DERIVED FROM AGENT.md §8 (Interfaces).

Request:  POST /api/chat/stream  {"content": "...", "agent_seat_id": "<optional>",
                                  "screen": {<optional screen description>}}
Response: text/event-stream, each line a JSON-framed SSE event:
          data: {"type": "chunk",    "content": "..."}  (one per chunk)
          data: {"type": "fill", "fill_id": "...", "form_id": "...",
                 "fields": {"<name>": {"value": ..., "source": "..."}}}
                                                         (the Screen Assistant filled
                                                          the open form)
          data: {"type": "complete"}                     (after each turn)
          data: {"type": "error",    "message": "..."}   (on failure)

Per-user mode: token comes via `Authorization: Bearer <jwt>`, same as
every other per-user endpoint. Missing/invalid token → 401 before the
stream starts. Single mode: no token required.

``agent_seat_id`` (per-user mode only) talks to one of the caller's agent seats:
``org_agent:chat`` resolves it before the stream starts, so a refusal or a vacant
seat is a 403/404/409, never an error event mid-stream (CRADLE-DECISIONS.md #45).

``screen`` (per-user mode only) is the Assistant panel: the message goes to the
caller's company's Screen Assistant through ``org_screen_assistant:ask``
(CRADLE-DECISIONS.md #99), resolved the same way before the stream starts. It is
the current screen's description (``agent/screens/description.py``), validated
here — a malformed one is a 422 — and given to the model as data (#100).
"""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from typing import Any

from fastapi import APIRouter, Depends, Header, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from agent.authz import NotPermitted
from agent.chat import ChatHandler, ChatTarget, StreamEvent
from agent.routes.auth_routes import _require_user
from agent.routes.dependencies import get_handler, get_settings
from agent.routes.identity import get_principal
from agent.screens.description import ScreenDescription
from agent.services import agent_seats, screen
from agent.services.errors import Invalid, Refused
from agent.settings import Settings
from agent.toolkits.adapter import AgentAdapter

router = APIRouter()


class ChatStreamRequest(BaseModel):
    content: str
    agent_seat_id: str | None = None
    #: The current screen's description, from the Assistant panel (#99, #100).
    screen: ScreenDescription | None = None


def _target(request: Request, authorization: str | None, settings: Settings,
            seat_id: str) -> ChatTarget:
    """The agent seat the caller is talking to — through ``org_agent:chat``."""
    if not settings.is_per_user:
        raise Invalid("agent seats exist only in per-user mode")
    principal = get_principal(request, authorization, settings)
    seat = agent_seats.chat_target(principal, seat_id)
    return ChatTarget(seat_id=seat["seat_id"], agent_id=seat["agent_id"], title=seat["title"],
                      job=seat["job"], fabric=seat["fabric_name"],
                      adapter=AgentAdapter(request.app.state.principals))


def _screen_target(request: Request, authorization: str | None, settings: Settings,
                   screen_now: ScreenDescription) -> ChatTarget:
    """The caller's company's Screen Assistant — through ``org_screen_assistant:ask``."""
    if not settings.is_per_user:
        raise Invalid("the Screen Assistant exists only in per-user mode")
    person = get_principal(request, authorization, settings)
    try:
        seat = screen.screen_target(person, screen_now.form.id if screen_now.form else None)
    except NotPermitted as refused:
        if refused.capability != screen.ASK:
            raise
        raise Refused(screen.NO_ACCESS) from refused  # in the panel's words (#105)
    return ChatTarget(seat_id=seat["seat_id"], agent_id=seat["agent_id"], title=seat["title"],
                      job=seat["job"], fabric=seat["fabric_name"],
                      adapter=AgentAdapter(request.app.state.principals), screen=screen_now,
                      form_id=seat["form_id"], requester=person)


def _chosen_target(req: ChatStreamRequest, request: Request, authorization: str | None,
                   settings: Settings) -> ChatTarget | None:
    if req.screen is not None and req.agent_seat_id:
        raise Invalid("a message goes to the Screen Assistant or to an agent seat, not both")
    if req.screen is not None:
        return _screen_target(request, authorization, settings, req.screen)
    return (_target(request, authorization, settings, req.agent_seat_id)
            if req.agent_seat_id else None)


def _sse(payload: dict[str, Any]) -> str:
    return f"data: {json.dumps(payload)}\n\n"


def _framed(chunk: str | StreamEvent) -> str:
    if isinstance(chunk, StreamEvent):
        return _sse({**chunk.body, "type": chunk.type})
    return _sse({"type": "chunk", "content": chunk})


@router.post("/api/chat/stream")
async def chat_stream(
    req: ChatStreamRequest,
    request: Request,
    authorization: str | None = Header(default=None),
    settings: Settings = Depends(get_settings),  # noqa: B008 — FastAPI DI, not a real call
    handler: ChatHandler = Depends(get_handler),  # noqa: B008 — FastAPI DI, not a real call
) -> StreamingResponse:
    user_id: str | None = None
    if settings.is_per_user:
        claims = _require_user(settings, authorization)
        user_id = claims.user_id
    target = _chosen_target(req, request, authorization, settings)
    stream = (handler.respond(req.content, user_id, target) if target
              else handler.respond(req.content, user_id))

    async def event_stream() -> AsyncIterator[str]:
        stream_alive = True
        try:
            async for chunk in stream:
                if stream_alive:
                    if await request.is_disconnected():
                        stream_alive = False
                        continue
                    yield _framed(chunk)
            if stream_alive and not await request.is_disconnected():
                yield _sse({"type": "complete"})
        except Exception as e:  # pragma: no cover - defensive
            if stream_alive:
                yield _sse({"type": "error", "message": str(e)})

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
