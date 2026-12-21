"""Time on a job, photos on a finding, and the assistant's signature on a customer
message (AGENT.md §5, §8; Decision 80)."""

from __future__ import annotations

import base64
import io
from datetime import UTC, datetime
from typing import Any

import pytest

from agent.services import documents as d
from agent.services import workshop as w
from agent.services.errors import Invalid, NotFound, Refused
from agent.services.messaging._outgoing import ASSISTANT_MARK
from agent.toolkits.messaging import _signed
from agent.transactions import connection, transactional
from tests.conftest import ListBus
from tests.services.conftest import MITSUBISHI, NISSAN, seat

COLOMBO = seat(NISSAN, garage="colombo")
JAFFNA = seat(NISSAN, garage="jaffna")


def _job(plate: str = "CAB-4521") -> dict[str, Any]:
    customer = w.create_customer(COLOMBO, "Nimal Perera", phone="077", garage="colombo")
    vehicle = w.add_vehicle(COLOMBO, customer["id"], plate, "Nissan", "X-Trail")
    return w.check_in(COLOMBO, vehicle["id"], complaint="brakes")


def _png() -> str:
    from PIL import Image

    buffer = io.BytesIO()
    Image.new("RGB", (8, 8), "white").save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode()


def test_one_timer_at_a_time_on_an_open_job(workshop: ListBus) -> None:
    kamal = seat(NISSAN, garage="colombo")
    first, second = _job(), _job("CAB-4522")
    w.clock_on(kamal, first["id"])
    with pytest.raises(Refused, match="clocked on to CAB-4521"):
        w.clock_on(kamal, second["id"])
    with pytest.raises(Refused, match="not clocked on"):
        w.clock_off(kamal, second["id"])
    stopped = w.clock_off(kamal, first["id"])
    assert stopped["stopped_at"] is not None
    assert w.get_job(kamal, first["id"])["clocked_minutes"] == 0
    w.clock_on(kamal, second["id"])                    # free again after clocking off
    with pytest.raises(NotFound):
        w.clock_on(JAFFNA, first["id"])                # another garage's job
    summary = d.garage_summary(seat(NISSAN))
    assert summary["hours_clocked"] >= 0 and "invoiced_per_clocked_hour" in summary


def test_time_goes_on_an_open_job_only(workshop: ListBus) -> None:
    job = _job()
    w.assign_job(COLOMBO, job["id"], "Kamal")
    w.complete_job(COLOMBO, job["id"])
    with pytest.raises(Refused, match="open job only"):
        w.clock_on(COLOMBO, job["id"])


def test_photos_on_a_finding(workshop: ListBus) -> None:
    job = _job()
    finding = w.raise_supplementary(COLOMBO, job["id"], "Wiper motor seized")
    photo = w.attach_photo(COLOMBO, finding["id"], "image/png", _png())
    assert w.get_estimate(COLOMBO, finding["id"])["photo_ids"] == [photo["id"]]
    seen = w.view_photo(COLOMBO, photo["id"])
    assert seen["content_type"] == "image/png" and base64.b64decode(seen["content_base64"])
    with pytest.raises(NotFound):
        w.view_photo(JAFFNA, photo["id"])
    with pytest.raises(NotFound):
        w.view_photo(seat(MITSUBISHI), photo["id"])
    with pytest.raises(Invalid, match="JPEG or PNG"):
        w.attach_photo(COLOMBO, finding["id"], "image/gif", _png())
    with pytest.raises(Invalid, match="base64"):
        w.attach_photo(COLOMBO, finding["id"], "image/png", "not base64!")
    for _ in range(4):
        w.attach_photo(COLOMBO, finding["id"], "image/png", _png())
    with pytest.raises(Refused, match="at most 5"):
        w.attach_photo(COLOMBO, finding["id"], "image/png", _png())


def test_an_agents_message_is_signed_once(workshop: ListBus) -> None:
    @transactional
    def company() -> None:
        connection().execute("INSERT INTO tenants (id, name) VALUES (%s, 'Nissan') "
                             "ON CONFLICT (id) DO NOTHING", (NISSAN,))

    company()
    customer = w.create_customer(COLOMBO, "Nimal Perera", phone="077", garage="colombo")
    signed = _signed(COLOMBO, {"customer_id": customer["id"], "body": "Your car is ready.  "})
    assert signed["body"] == f"Your car is ready.\n\n— Nissan Colombo {ASSISTANT_MARK}"
    assert _signed(COLOMBO, dict(signed))["body"] == signed["body"]      # never twice


def test_the_advisor_is_whoever_checked_in_and_a_promise_can_change(workshop: ListBus) -> None:
    job = _job()
    assert job["advisor_id"] == COLOMBO.id and job["promised_at"] is None
    promised = w.promise_job(COLOMBO, job["id"], "2026-10-11T17:00")
    # Typed without an offset, it is Colombo time (UTC+05:30).
    assert datetime.fromisoformat(promised["promised_at"]) == datetime(2026, 10, 11, 11, 30, tzinfo=UTC)
    assert w.get_job(COLOMBO, job["id"])["promised_at"] == promised["promised_at"]
    with pytest.raises(Invalid, match="ISO 8601"):
        w.promise_job(COLOMBO, job["id"], "tomorrow at five")
    with pytest.raises(NotFound):
        w.promise_job(JAFFNA, job["id"], "2026-10-11T17:00")
    w.assign_job(COLOMBO, job["id"], "Kamal")
    w.complete_job(COLOMBO, job["id"])
    with pytest.raises(Refused, match="open or in_progress"):
        w.promise_job(COLOMBO, job["id"], "2026-10-12T09:00")

