"""Parts end to end: a job asks for a part, stock is short, a PO is drafted, sent
and received, and the part ends up reserved for the job (AGENT.md §3, §5, §10)."""

from __future__ import annotations

import uuid
from typing import Any

import pytest

from agent.authz.capabilities import capability_of
from agent.authz.facts import known_facts
from agent.seats.piles import get as pile
from agent.services import parts as p
from agent.services import workshop as w
from agent.services.errors import Invalid, NotFound, Refused
from agent.services.messaging import _mail
from agent.transactions import connection, transactional
from tests.conftest import ListBus
from tests.services.conftest import ALL, NISSAN, PARTS, seat

COLOMBO = seat(NISSAN, garage="colombo")
JAFFNA = seat(NISSAN, garage="jaffna")


def _job() -> dict[str, Any]:
    customer = w.create_customer(COLOMBO, "Nimal Perera")
    vehicle = w.add_vehicle(COLOMBO, customer["id"], "CAB-4521", "Toyota", "Prado")
    return w.check_in(COLOMBO, vehicle["id"], complaint="brakes")


def _pads(garage_seat: Any = COLOMBO) -> dict[str, Any]:
    return p.add_stock_item(garage_seat, p.StockItemSpec("BP-100", "Front brake pads",
                                                         cost_price=6500, sell_price=9800))


def test_a_short_part_is_ordered_received_and_reserved(workshop: ListBus) -> None:
    job, pads = _job(), _pads()
    supplier = p.add_supplier(COLOMBO, "Lanka Auto Parts", email="orders@lap.example")
    request = p.request_parts(COLOMBO, job["id"], pads["id"], quantity=2)
    assert (request["status"], request["part"]) == ("requested", "Front brake pads")

    with pytest.raises(Refused, match="not enough free stock"):
        p.reserve_part(COLOMBO, request["id"])

    order = p.draft_purchase_order(COLOMBO, supplier["id"], [
        {"stock_item_id": pads["id"], "quantity": 2, "part_request_id": request["id"]}])
    assert (order["status"], order["total"], order["supplier"]) == ("draft", 13000.0,
                                                                   "Lanka Auto Parts")
    assert p.list_part_requests(COLOMBO, status="on_order")["items"][0]["id"] == request["id"]
    with pytest.raises(Refused, match="only a sent order"):
        p.receive_purchase_order(COLOMBO, order["id"])

    assert p.send_purchase_order(COLOMBO, order["id"])["status"] == "sent"
    with pytest.raises(Refused, match="only a draft"):
        p.send_purchase_order(COLOMBO, order["id"])
    assert p.receive_purchase_order(COLOMBO, order["id"])["status"] == "received"

    assert p.list_part_requests(COLOMBO, status="reserved", job_id=job["id"])["items"][0]["quantity"] == 2
    stock = p.list_stock(COLOMBO, "BP-100")["items"][0]
    assert (stock["on_hand"], stock["reserved"]) == (2, 2)
    assert [o["id"] for o in p.list_purchase_orders(COLOMBO, status="received")["items"]] == [order["id"]]
    assert p.get_purchase_order(COLOMBO, order["id"])["lines"][0]["part_no"] == "BP-100"
    assert ("purchase_order:send", "succeeded") in workshop.outcomes


def test_sending_emails_the_order_to_the_supplier_once(workshop: ListBus) -> None:
    sent: list[_mail.Email] = []
    _mail.install_transport(sent.append)
    pads = _pads()
    supplier = p.add_supplier(COLOMBO, "Lanka Auto Parts", email="orders@lap.example")
    order = p.draft_purchase_order(COLOMBO, supplier["id"],
                                   [{"stock_item_id": pads["id"], "quantity": 2}])
    p.send_purchase_order(COLOMBO, order["id"])
    with pytest.raises(Refused, match="only a draft"):
        p.send_purchase_order(COLOMBO, order["id"])

    assert len(sent) == 1
    email = sent[0]
    assert email.to == "orders@lap.example"
    assert email.subject == f"Purchase order {order['id'][:8]} — Colombo"
    assert "BP-100  Front brake pads  x 2  @ LKR 6,500.00" in email.body
    assert "Total: LKR 13,000.00" in email.body and "Deliver to: Colombo garage" in email.body


def test_an_order_that_cannot_be_emailed_stays_a_draft(workshop: ListBus) -> None:
    pads = _pads()
    silent = p.add_supplier(COLOMBO, "No Email Ltd")
    order = p.draft_purchase_order(COLOMBO, silent["id"],
                                   [{"stock_item_id": pads["id"], "quantity": 1}])
    with pytest.raises(Refused, match="no email address"):
        p.send_purchase_order(COLOMBO, order["id"])
    assert p.get_purchase_order(COLOMBO, order["id"])["status"] == "draft"

    def refuse(email: _mail.Email) -> None:
        raise _mail.DeliveryFailed("the mail server did not accept the email (down)")

    _mail.install_transport(refuse)
    supplier = p.add_supplier(COLOMBO, "Lanka Auto Parts", email="orders@lap.example")
    order = p.draft_purchase_order(COLOMBO, supplier["id"],
                                   [{"stock_item_id": pads["id"], "quantity": 1}])
    with pytest.raises(Refused, match="did not accept"):
        p.send_purchase_order(COLOMBO, order["id"])
    assert p.get_purchase_order(COLOMBO, order["id"])["status"] == "draft"


def test_a_part_in_stock_is_reserved_at_once(workshop: ListBus) -> None:
    job, pads = _job(), _pads()
    supplier = p.add_supplier(COLOMBO, "Lanka Auto Parts", email="orders@lap.example")
    stocked = p.draft_purchase_order(COLOMBO, supplier["id"],
                                     [{"stock_item_id": pads["id"], "quantity": 4}])
    p.send_purchase_order(COLOMBO, stocked["id"])
    p.receive_purchase_order(COLOMBO, stocked["id"])
    request = p.request_parts(COLOMBO, job["id"], pads["id"])
    assert p.reserve_part(COLOMBO, request["id"])["status"] == "reserved"
    with pytest.raises(Refused, match="is reserved"):
        p.reserve_part(COLOMBO, request["id"])


def test_reorder_levels_and_the_parts_piles(workshop: ListBus) -> None:
    job, pads = _job(), _pads()
    supplier = p.add_supplier(COLOMBO, "Lanka Auto Parts")
    level = p.set_reorder_level(COLOMBO, pads["id"], 2, preferred_supplier_id=supplier["id"])
    assert (level["reorder_level"], level["preferred_supplier_id"]) == (2, supplier["id"])
    request = p.request_parts(COLOMBO, job["id"], pads["id"])
    assert [s["id"] for s in p.list_stock(COLOMBO, low_only=True)["items"]] == [pads["id"]]

    @transactional
    def piles() -> tuple[list[Any], list[Any], list[Any]]:
        requested, low = pile("part_request:requested"), pile("stock:low")
        assert requested is not None and low is not None
        conn = connection()
        return (list(requested(conn, COLOMBO)), list(low(conn, COLOMBO)),
                list(requested(conn, JAFFNA)))

    waiting, short, jaffna = piles()
    assert [e for e, _ in waiting] == [request["id"]] and [e for e, _ in short] == [pads["id"]]
    assert jaffna == []


def test_the_garage_boundary_holds_for_parts(workshop: ListBus) -> None:
    job, colombo_pads = _job(), _pads()
    jaffna_pads = p.add_stock_item(JAFFNA, p.StockItemSpec("BP-100", "Front brake pads", 6500, 9800))
    supplier = p.add_supplier(COLOMBO, "Lanka Auto Parts")
    with pytest.raises(NotFound):
        p.request_parts(JAFFNA, job["id"], jaffna_pads["id"])
    company = seat(NISSAN)
    with pytest.raises(Invalid, match="job's own garage"):
        p.request_parts(company, job["id"], jaffna_pads["id"])
    with pytest.raises(Invalid, match="one garage"):
        p.draft_purchase_order(company, supplier["id"], [
            {"stock_item_id": colombo_pads["id"], "quantity": 1},
            {"stock_item_id": jaffna_pads["id"], "quantity": 1}])
    order = p.draft_purchase_order(COLOMBO, supplier["id"],
                                   [{"stock_item_id": colombo_pads["id"], "quantity": 1}])
    with pytest.raises(NotFound):
        p.send_purchase_order(JAFFNA, order["id"])
    assert p.list_purchase_orders(JAFFNA)["items"] == []


def test_cost_prices_and_supplier_terms_can_be_hidden(workshop: ListBus) -> None:
    _pads()
    p.add_supplier(COLOMBO, "Lanka Auto Parts", terms="30 days")
    advisor = seat(NISSAN, ALL | PARTS, garage="colombo",
                   denied={"stock": frozenset({"cost_price"}), "supplier": frozenset({"terms"})})
    item = p.list_stock(advisor)["items"][0]
    assert "cost_price" not in item and item["sell_price"] == 9800
    assert "terms" not in p.list_suppliers(advisor)["items"][0]


def test_bad_input_is_refused(workshop: ListBus) -> None:
    job, pads = _job(), _pads()
    supplier = p.add_supplier(COLOMBO, "Lanka Auto Parts")
    with pytest.raises(Invalid):
        p.add_stock_item(COLOMBO, p.StockItemSpec(" ", "x", 1, 2))
    with pytest.raises(Invalid):
        p.add_stock_item(COLOMBO, p.StockItemSpec("X-1", "x", -1, 2))
    with pytest.raises(Invalid):
        p.request_parts(COLOMBO, job["id"], pads["id"], quantity=0)
    with pytest.raises(Invalid):
        p.draft_purchase_order(COLOMBO, supplier["id"], [])
    with pytest.raises(Invalid):
        p.draft_purchase_order(COLOMBO, supplier["id"], [{"stock_item_id": pads["id"], "quantity": 0}])
    with pytest.raises(Invalid):
        p.add_supplier(COLOMBO, "  ")
    with pytest.raises(NotFound):
        p.draft_purchase_order(COLOMBO, "nope", [{"stock_item_id": pads["id"], "quantity": 1}])
    w.assign_job(COLOMBO, job["id"], "Kamal")
    w.complete_job(COLOMBO, job["id"])
    with pytest.raises(Refused, match="open work"):
        p.request_parts(COLOMBO, job["id"], pads["id"])


def test_the_po_value_fact_costs_the_lines(workshop: ListBus) -> None:
    from agent.authz import facts

    pads = _pads()
    assert "po_value" in known_facts()

    @transactional
    def value() -> Any:
        return facts._FACTS["po_value"](connection(), {"lines": [  # noqa: SLF001
            {"stock_item_id": pads["id"], "quantity": 3}]})

    assert value() == 19500.0


def test_a_rule_on_po_value_is_refused_to_whoever_cannot_see_cost(workshop: ListBus) -> None:
    """CRADLE-DECISIONS.md #110: tried with different numbers, ``facts.po_value <= X``
    would tell an advisor the cost price their group hides."""
    from agent.garage_groups import GROUPS
    from agent.services.agent_seats.limits import set_delegation_condition

    hidden = next(g.hidden for g in GROUPS if g.name == "advisors")
    assert "cost_price" in hidden["stock"]
    rights = ALL | PARTS | {"org_agent:set_condition"}
    advisor = seat(NISSAN, rights, denied={r: frozenset(c) for r, c in hidden.items()})
    rule = ("purchase_order:draft", "facts.po_value <= 50000", "Orders up to 50,000")
    with pytest.raises(Refused, match=r"facts\.po_value.*cannot see"):
        set_delegation_condition(advisor, str(uuid.uuid4()), *rule)
    with pytest.raises(NotFound):  # past the check, to the seat it names
        set_delegation_condition(seat(NISSAN, rights), str(uuid.uuid4()), *rule)


def test_sending_a_po_always_asks_a_person() -> None:
    spec = capability_of(p.send_purchase_order)
    assert spec is not None and (spec.risk, spec.preauthorizable) == ("external", False)


def test_the_parts_tools() -> None:
    from agent.toolkits.parts import PARTS_TOOLS, _stock_item

    keys = {capability_of(t.handler).key for t in PARTS_TOOLS}  # type: ignore[union-attr]
    assert keys == PARTS
    built = _stock_item(COLOMBO, {"part_no": "X", "name": "y", "cost_price": 1, "sell_price": 2})
    assert built["spec"] == p.StockItemSpec("X", "y", 1, 2)
    with pytest.raises(ValueError, match="unknown"):
        _stock_item(COLOMBO, {"part_no": "X", "seat": "other"})


def test_parts_case_records(workshop: ListBus) -> None:
    from agent.authz.records import loader_for

    job, pads = _job(), _pads()
    supplier = p.add_supplier(COLOMBO, "Lanka Auto Parts")
    request = p.request_parts(COLOMBO, job["id"], pads["id"])
    order = p.draft_purchase_order(COLOMBO, supplier["id"],
                                   [{"stock_item_id": pads["id"], "quantity": 1}])

    @transactional
    def load() -> list[Any]:
        conn = connection()
        return [loader_for(r)(conn, i) for r, i in (  # type: ignore[misc]
            ("stock", pads["id"]), ("part_request", request["id"]),
            ("purchase_order", order["id"]), ("purchase_order", "nonsense"))]

    stock, part_request, purchase_order, missing = load()
    assert {stock["garage"], part_request["garage"], purchase_order["garage"]} == {"colombo"}
    assert missing is None
