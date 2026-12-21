"""Garage Desk's lists come a page at a time, complete across pages (Decision 95)."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

import pytest

from agent import paging
from agent.services import documents as d
from agent.services import parts as p
from agent.services import workshop as w
from agent.services.errors import Invalid
from agent.services.workshop._scope import newest, paged, visible
from agent.transactions import transactional
from tests.conftest import ListBus
from tests.services.conftest import NISSAN, seat

COLOMBO = seat(NISSAN, garage="colombo")
JAFFNA = seat(NISSAN, garage="jaffna")


def _walk(fetch: Callable[..., dict[str, Any]], limit: int = 2) -> list[list[dict[str, Any]]]:
    """Every page of a list, ``limit`` at a time."""
    pages, cursor = [], None
    while True:
        page = fetch(limit=limit, cursor=cursor)
        pages.append(page["items"])
        cursor = page["next_cursor"]
        if cursor is None:
            return pages


def test_customers_are_listed_by_name_without_a_search(workshop: ListBus) -> None:
    for name in ("Rizwan", "Anoma", "Nimal", "Kamal", "Shanthi"):
        w.create_customer(COLOMBO, name)
    pages = _walk(lambda **pg: w.find_customers(COLOMBO, **pg))
    assert [[c["name"] for c in page] for page in pages] == [
        ["Anoma", "Kamal"], ["Nimal", "Rizwan"], ["Shanthi"]]
    narrowed = w.find_customers(COLOMBO, "an")["items"]
    assert [c["name"] for c in narrowed] == ["Anoma", "Rizwan", "Shanthi"]
    assert w.find_customers(JAFFNA) == {"items": [], "next_cursor": None}  # Colombo's stay in Colombo


def test_a_page_that_ends_the_list_says_so(workshop: ListBus) -> None:
    w.create_customer(COLOMBO, "Anoma")
    w.create_customer(COLOMBO, "Kamal")
    assert w.find_customers(COLOMBO, limit=2)["next_cursor"] is None
    assert w.find_customers(COLOMBO, limit=1)["next_cursor"] is not None


def test_jobs_stock_and_suppliers_are_complete_across_pages(workshop: ListBus) -> None:
    customer = w.create_customer(COLOMBO, "Nimal Perera")
    jobs = []
    for plate in ("CAB-1", "CAB-2", "CAB-3"):
        vehicle = w.add_vehicle(COLOMBO, customer["id"], plate, "Nissan", "Sunny")
        jobs.append(w.check_in(COLOMBO, vehicle["id"])["id"])
    assert [j["id"] for page in _walk(lambda **pg: w.list_jobs(COLOMBO, **pg)) for j in page] == jobs

    for part_no, name in (("C-1", "Cabin filter"), ("A-1", "Air filter"), ("O-1", "Oil filter")):
        p.add_stock_item(COLOMBO, p.StockItemSpec(part_no, name, 100, 200))
    stock = [s["name"] for page in _walk(lambda **pg: p.list_stock(COLOMBO, **pg)) for s in page]
    assert stock == ["Air filter", "Cabin filter", "Oil filter"]

    for name in ("Lanka Auto Parts", "Colombo Motors", "Jaffna Spares"):
        p.add_supplier(COLOMBO, name)
    suppliers = [s["name"] for page in _walk(lambda **pg: p.list_suppliers(COLOMBO, **pg), 1) for s in page]
    assert suppliers == ["Colombo Motors", "Jaffna Spares", "Lanka Auto Parts"]


def test_newest_first_pages_backwards_in_time(workshop: ListBus) -> None:
    customer = w.create_customer(COLOMBO, "Nimal Perera")
    opened = [w.check_in(COLOMBO, w.add_vehicle(COLOMBO, customer["id"], f"CAB-{n}", "Nissan", "Leaf")["id"])["id"]
              for n in range(3)]

    @transactional
    def newest_jobs(limit: int, cursor: str | None) -> dict[str, Any]:
        clause, params = visible(COLOMBO, "job")
        return paged(COLOMBO, "job", f"SELECT id{{keys}} FROM jobs WHERE {clause}",  # nosec B608
                     params, (newest("opened_at"), ("id", "uuid")), limit, cursor)

    assert [j["id"] for page in _walk(newest_jobs) for j in page] == opened[::-1]


def test_a_bad_cursor_or_limit_is_refused(workshop: ListBus) -> None:
    with pytest.raises(Invalid):
        w.find_customers(COLOMBO, cursor="not-a-cursor")
    with pytest.raises(Invalid):
        w.find_customers(COLOMBO, limit=0)
    with pytest.raises(Invalid):
        w.find_customers(COLOMBO, limit=paging.MAX_LIMIT + 1)


def test_the_csv_export_reads_every_page(workshop: ListBus, monkeypatch: pytest.MonkeyPatch) -> None:
    for name in ("Anoma", "Kamal", "Nimal"):
        w.create_customer(COLOMBO, name)
    monkeypatch.setattr(paging, "MAX_LIMIT", 2)  # two to a page, so three customers take two
    assert d.export_csv(COLOMBO, "customers")["rows"] == 3
