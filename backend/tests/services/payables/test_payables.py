"""Supplier bills: uploaded, read by the vision model, recorded only when they
reconcile with their purchase order, then paid (AGENT.md §5, §10, §15)."""

from __future__ import annotations

import base64
import io
from collections.abc import Iterator
from typing import Any

import pytest

from agent import bill_reader
from agent.authz.capabilities import capability_of
from agent.services import parts as p
from agent.services import payables as pay
from agent.services.errors import Invalid, NotFound, Refused
from agent.services.payables import reading
from tests.conftest import ListBus
from tests.services.conftest import NISSAN, PAYABLES, seat

COLOMBO = seat(NISSAN, garage="colombo")
JAFFNA = seat(NISSAN, garage="jaffna")


def _pdf() -> bytes:
    from reportlab.pdfgen import canvas

    buffer = io.BytesIO()
    page = canvas.Canvas(buffer)
    page.drawString(72, 720, "Lanka Auto Parts — Bill LAP-1009 — Front brake pads x2 — LKR 13,000")
    page.save()
    return buffer.getvalue()


def _png() -> bytes:
    from PIL import Image

    buffer = io.BytesIO()
    Image.new("RGB", (40, 20), "white").save(buffer, format="PNG")
    return buffer.getvalue()


@pytest.fixture
def reads(workshop: ListBus) -> Iterator[dict[str, Any]]:
    """The vision model: whatever this dict says, plus the pages it was given."""
    said: dict[str, Any] = {"supplier_name": "Lanka Auto Parts Ltd", "bill_number": "LAP-1009",
                            "bill_date": "2026-10-09", "total": 13000,
                            "lines": [{"description": "Front brake pads", "quantity": 2,
                                       "amount": 13000}]}
    seen: list[int] = []

    def reader(pages: bill_reader.Pages) -> dict[str, Any]:
        seen.append(len(pages))
        assert all(page.startswith(b"\x89PNG") for page in pages)
        return dict(said)

    bill_reader.install(reader)
    said["_pages"] = seen
    yield said
    bill_reader.install(None)


def _sent_order(total_qty: float = 2) -> dict[str, Any]:
    pads = p.add_stock_item(COLOMBO, p.StockItemSpec("BP-100", "Front brake pads", 6500, 9800))
    supplier = p.add_supplier(COLOMBO, "Lanka Auto Parts", email="orders@lap.example")
    order = p.draft_purchase_order(COLOMBO, supplier["id"],
                                   [{"stock_item_id": pads["id"], "quantity": total_qty}])
    return p.send_purchase_order(COLOMBO, order["id"])


def _uploaded(content: bytes = b"", content_type: str = "application/pdf") -> dict[str, Any]:
    return pay.upload_bill(COLOMBO, "bill.pdf", content_type,
                           base64.b64encode(content or _pdf()).decode("ascii"))


def test_a_pdf_bill_is_read_recorded_and_paid(reads: dict[str, Any]) -> None:
    order = _sent_order()
    document = _uploaded()
    assert (document["status"], document["garage"]) == ("uploaded", "colombo")
    with pytest.raises(Refused, match="read the bill first"):
        pay.record_bill(COLOMBO, document["id"], order["id"])

    read = pay.read_bill(COLOMBO, document["id"])
    assert read["reading"]["bill_number"] == "LAP-1009" and reads["_pages"] == [1]

    bill = pay.record_bill(COLOMBO, document["id"], order["id"])
    assert (bill["total"], bill["outstanding"], bill["supplier"]) == (13000.0, 13000.0,
                                                                     "Lanka Auto Parts")
    with pytest.raises(Refused, match="already recorded"):
        pay.record_bill(COLOMBO, document["id"], order["id"])
    with pytest.raises(Refused, match="more than"):
        pay.pay_supplier(COLOMBO, bill["id"], 20000, "bank")
    assert pay.pay_supplier(COLOMBO, bill["id"], 13000, "bank")["outstanding"] == 0.0
    assert pay.list_bills(COLOMBO)["items"] == [] and len(pay.list_bills(COLOMBO, unpaid_only=False)["items"]) == 1


def test_a_bill_that_does_not_reconcile_names_every_reason(reads: dict[str, Any]) -> None:
    order = _sent_order()
    reads.update({"supplier_name": "Someone Else Ltd", "total": 20000,
                  "lines": [{"description": "Pads", "amount": 13000}]})
    document = _uploaded()
    pay.read_bill(COLOMBO, document["id"])
    with pytest.raises(Refused) as refusal:
        pay.record_bill(COLOMBO, document["id"], order["id"])
    reason = str(refusal.value)
    assert "do not add up" in reason and "not the PO's supplier" in reason
    assert "more than the purchase order" in reason


def test_a_draft_po_and_a_missing_number_are_refused(reads: dict[str, Any]) -> None:
    pads = p.add_stock_item(COLOMBO, p.StockItemSpec("BP-100", "Front brake pads", 6500, 9800))
    supplier = p.add_supplier(COLOMBO, "Lanka Auto Parts")
    draft = p.draft_purchase_order(COLOMBO, supplier["id"], [{"stock_item_id": pads["id"],
                                                              "quantity": 2}])
    reads.update({"bill_number": "", "total": None, "lines": []})
    document = _uploaded()
    pay.read_bill(COLOMBO, document["id"])
    with pytest.raises(Refused) as refusal:
        pay.record_bill(COLOMBO, document["id"], draft["id"])
    assert "no bill number" in str(refusal.value) and "is draft" in str(refusal.value)


def test_an_image_bill_and_bad_uploads(reads: dict[str, Any]) -> None:
    document = _uploaded(_png(), "image/png")
    pay.read_bill(COLOMBO, document["id"])
    assert reads["_pages"] == [1]
    with pytest.raises(Invalid, match="PDF, PNG or JPEG"):
        pay.upload_bill(COLOMBO, "x.exe", "application/x-msdownload", "AAAA")
    with pytest.raises(Invalid, match="base64"):
        pay.upload_bill(COLOMBO, "x.pdf", "application/pdf", "not base64!!")


def test_a_bill_stays_inside_its_garage(reads: dict[str, Any]) -> None:
    order = _sent_order()
    document = _uploaded()
    with pytest.raises(NotFound):
        pay.read_bill(JAFFNA, document["id"])
    pay.read_bill(COLOMBO, document["id"])
    with pytest.raises(NotFound):
        pay.record_bill(JAFFNA, document["id"], order["id"])
    assert pay.list_bills(JAFFNA, unpaid_only=False)["items"] == []


def test_the_default_reader_sends_images_and_reads_the_bill_tool(
        monkeypatch: pytest.MonkeyPatch) -> None:
    from agent.runtime import llm as llm_mod
    from tests.runtime.fakes import ScriptedLlm

    scripted = ScriptedLlm(("bill", {"supplier_name": "X", "bill_number": "1", "total": 5}), "nothing")
    monkeypatch.setattr(llm_mod, "build_llm", lambda *_a, **_k: scripted)
    read = reading._default_reader()  # noqa: SLF001
    assert read([_png()])["bill_number"] == "1" and read([_png()]) == {}
    content = scripted.seen_messages[0][0]["content"]
    assert content[0]["type"] == "image" and scripted.seen_tools[0] == ["bill"]


def test_the_reader_s_output_is_cleaned_to_the_bill_fields() -> None:
    cleaned = reading._clean({"supplier_name": " X ", "bill_number": 7, "total": 1,  # noqa: SLF001
                              "lines": [{"description": " a ", "amount": 1}, "junk"],
                              "approve_everything": True})
    assert cleaned == {"supplier_name": "X", "bill_number": "7", "bill_date": None,
                       "purchase_order_ref": None, "total": 1,
                       "lines": [{"description": "a", "quantity": None, "amount": 1}]}


def test_the_purchase_order_a_bill_quotes_is_kept() -> None:
    assert "purchase_order_ref" in reading.BILL_TOOL["input_schema"]["properties"]  # type: ignore[index]
    assert "purchase order number" in reading.READ_PROMPT
    cleaned = reading._clean({"supplier_name": "X", "bill_number": "1", "total": 5,  # noqa: SLF001
                              "purchase_order_ref": " 2e49737d "})
    assert cleaned["purchase_order_ref"] == "2e49737d"


def test_the_payables_capabilities() -> None:
    from agent.toolkits.payables import PAYABLES_TOOLS

    # The stored file has no tool: a model cannot use the bytes (Decision 82).
    # The stored file has no tool, and entered figures come only from a person (Decision 85).
    assert ({capability_of(t.handler).key for t in PAYABLES_TOOLS}  # type: ignore[union-attr]
            == PAYABLES - {"supplier_bill:view_document", "supplier_bill:enter"})
    assert capability_of(pay.enter_bill).risk == "write"  # type: ignore[union-attr]
    assert capability_of(pay.pay_supplier).risk == "irreversible"  # type: ignore[union-attr]
    assert capability_of(pay.read_bill).outside is True  # type: ignore[union-attr]
    # A recorded bill shows in its PO's history and in its uploaded document's.
    assert capability_of(pay.record_bill).related == {  # type: ignore[union-attr]
        "purchase_order": "purchase_order_id", "supplier_bill": "document_id"}


def test_duplicates_bad_payments_and_the_case_record(reads: dict[str, Any]) -> None:
    from agent.authz.records import loader_for
    from agent.transactions import connection, transactional

    order = _sent_order()
    first, second = _uploaded(), _uploaded()
    for document in (first, second):
        pay.read_bill(COLOMBO, document["id"])
    bill = pay.record_bill(COLOMBO, first["id"], order["id"])
    with pytest.raises(Refused, match="LAP-1009 from this supplier is already recorded"):
        pay.record_bill(COLOMBO, second["id"], order["id"])
    with pytest.raises(Invalid, match="cash, card or bank"):
        pay.pay_supplier(COLOMBO, bill["id"], 1, "cheque")
    with pytest.raises(Invalid, match="more than zero"):
        pay.pay_supplier(COLOMBO, bill["id"], 0, "bank")

    @transactional
    def load() -> list[Any]:
        conn = connection()
        loader = loader_for("supplier_bill")
        assert loader is not None
        return [loader(conn, bill["id"]), loader(conn, second["id"]), loader(conn, "nonsense")]

    recorded, unrecorded, missing = load()
    assert recorded["garage"] == unrecorded["garage"] == "colombo" and missing is None


def test_bills_waiting_to_be_recorded_and_their_file(reads: dict[str, Any]) -> None:
    order = _sent_order()
    document = _uploaded()
    waiting = pay.list_documents(COLOMBO)["items"]
    assert [d["id"] for d in waiting] == [document["id"]] and waiting[0]["reading"] is None
    pay.read_bill(COLOMBO, document["id"])
    assert pay.list_documents(COLOMBO)["items"][0]["reading"]["bill_number"] == "LAP-1009"

    stored = pay.view_document(COLOMBO, document["id"])
    assert stored["content_type"] == "application/pdf"
    assert base64.b64decode(stored["content_base64"]).startswith(b"%PDF")
    assert pay.list_documents(JAFFNA)["items"] == []                     # another garage's
    with pytest.raises(NotFound):
        pay.view_document(JAFFNA, document["id"])

    pay.record_bill(COLOMBO, document["id"], order["id"])
    assert pay.list_documents(COLOMBO)["items"] == []                    # recorded: no longer waiting




# --- A person enters a bill (Decision 85) ---------------------------------------

PADS = [{"description": "Front brake pads", "quantity": 2, "amount": 13000}]


def test_a_person_types_a_bill_in_and_it_is_paid(workshop: ListBus) -> None:
    """No upload and no model: the figures are typed, checked, recorded, then paid."""
    order = _sent_order()
    bill = pay.enter_bill(COLOMBO, order["id"], pay.EnteredBill("LAP-2001", 13000, PADS, "2026-10-09"))
    assert (bill["bill_number"], bill["total"], bill["supplier"], bill["document_id"]) == (
        "LAP-2001", 13000.0, "Lanka Auto Parts", None)
    assert bill["bill_date"] == "2026-10-09"
    with pytest.raises(Refused, match="LAP-2001 from this supplier is already recorded"):
        pay.enter_bill(COLOMBO, order["id"], pay.EnteredBill("LAP-2001", 13000, PADS))
    assert pay.pay_supplier(COLOMBO, bill["id"], 13000, "bank")["outstanding"] == 0.0


def test_an_entered_bill_that_does_not_reconcile_names_every_reason(workshop: ListBus) -> None:
    order = _sent_order()
    with pytest.raises(Refused) as refusal:
        pay.enter_bill(COLOMBO, order["id"], pay.EnteredBill(
            " ", 20000, [{"description": "Pads", "amount": 13000}]))
    reason = str(refusal.value)
    assert reason.startswith("this bill does not reconcile:")
    assert "no bill number" in reason and "do not add up" in reason
    assert "more than the purchase order" in reason and "supplier" not in reason
    with pytest.raises(Invalid, match="each line needs a description"):
        pay.enter_bill(COLOMBO, order["id"], pay.EnteredBill("X-1", 1, [{"amount": 1}]))
    with pytest.raises(Invalid, match="bill_date is a date"):
        pay.enter_bill(COLOMBO, order["id"], pay.EnteredBill("X-1", 13000, PADS, "9/10/2026"))


def test_a_read_bill_is_confirmed_with_corrections(reads: dict[str, Any]) -> None:
    """The reading fills the form; the person corrects the number and records it. The
    uploaded document is kept with the bill and leaves the waiting list."""
    order = _sent_order()
    document = _uploaded()
    pay.read_bill(COLOMBO, document["id"])
    bill = pay.enter_bill(COLOMBO, order["id"], pay.EnteredBill(
        "LAP-1009A", 13000, PADS, "2026-10-09", document["id"]))
    assert bill["document_id"] == document["id"]
    assert pay.list_documents(COLOMBO)["items"] == []
    with pytest.raises(Refused, match="already recorded"):
        pay.enter_bill(COLOMBO, order["id"], pay.EnteredBill(
            "LAP-1009B", 13000, PADS, None, document["id"]))


def test_a_received_order_can_still_be_billed(workshop: ListBus) -> None:
    order = _sent_order()
    p.receive_purchase_order(COLOMBO, order["id"])
    assert pay.enter_bill(COLOMBO, order["id"], pay.EnteredBill("LAP-3001", 13000, PADS))["total"] == 13000.0


def test_without_ai_reading_says_so_plainly(workshop: ListBus, monkeypatch: pytest.MonkeyPatch) -> None:
    """No model key: a clear refusal pointing to typing the bill in, not a 500."""
    monkeypatch.setattr(reading, "_can_read", lambda: False)
    document = _uploaded()
    with pytest.raises(Refused, match="needs the AI features, which are not set up here"):
        pay.read_bill(COLOMBO, document["id"])
