"""The bill inbox: a watched folder whose bills are uploaded like a person's, so the
Parts agent picks them up (Decision 85)."""

from __future__ import annotations

import base64
import json
from pathlib import Path

import httpx

from scripts import bill_inbox


def _client(answer: httpx.Response | Exception, seen: list[dict[str, object]]) -> httpx.Client:
    def handle(request: httpx.Request) -> httpx.Response:
        if isinstance(answer, Exception):
            raise answer
        seen.append(json.loads(request.content))
        return answer
    return httpx.Client(base_url="http://garage.test", transport=httpx.MockTransport(handle))


def test_a_bill_dropped_in_is_uploaded_and_filed_away(tmp_path: Path) -> None:
    (tmp_path / "LAP-20417.jpg").write_bytes(b"\xff\xd8jpeg")
    (tmp_path / "notes.txt").write_text("not a bill")
    (tmp_path / "~LAP-1.pdf").write_bytes(b"%PDF partial")
    seen: list[dict[str, object]] = []
    http = _client(httpx.Response(201, json={"id": "doc-1"}), seen)

    done = bill_inbox.sweep(http, {"Authorization": "Bearer t"}, tmp_path, "colombo")

    assert done == [("LAP-20417.jpg", "uploaded", "doc-1")]
    assert seen == [{"filename": "LAP-20417.jpg", "content_type": "image/jpeg", "garage": "colombo",
                     "content_base64": base64.b64encode(b"\xff\xd8jpeg").decode("ascii")}]
    assert (tmp_path / "uploaded" / "LAP-20417.jpg").exists()
    assert sorted(p.name for p in tmp_path.iterdir() if p.is_file()) == ["notes.txt", "~LAP-1.pdf"]


def test_a_refused_bill_is_set_aside_with_its_reason(tmp_path: Path) -> None:
    (tmp_path / "huge.pdf").write_bytes(b"%PDF")
    http = _client(httpx.Response(422, json={"detail": "a bill must be between 1 byte and 10 MB"}), [])

    assert bill_inbox.sweep(http, {}, tmp_path)[0][1] == "refused"
    reason = (tmp_path / "refused" / "huge.pdf.txt").read_text(encoding="utf-8")
    assert "422" in reason and "10 MB" in reason


def test_a_bill_stays_for_the_next_pass_when_the_backend_is_down(tmp_path: Path) -> None:
    (tmp_path / "bill.png").write_bytes(b"\x89PNG")
    for answer in (httpx.ConnectError("refused"), httpx.Response(503, text="starting"),
                   httpx.Response(401, text="token expired")):
        assert bill_inbox.sweep(_client(answer, []), {}, tmp_path)[0][1] == "retry"
    assert (tmp_path / "bill.png").exists() and not (tmp_path / "uploaded").exists()


def test_a_name_already_filed_is_not_overwritten(tmp_path: Path) -> None:
    (tmp_path / "uploaded").mkdir()
    (tmp_path / "uploaded" / "bill.pdf").write_bytes(b"first")
    (tmp_path / "bill.pdf").write_bytes(b"second")
    bill_inbox.sweep(_client(httpx.Response(201, json={"id": "d2"}), []), {}, tmp_path)
    assert sorted(p.read_bytes() for p in (tmp_path / "uploaded").iterdir()) == [b"first", b"second"]
