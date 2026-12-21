"""Facts — what a condition needs to know that only the database can tell it.

DERIVED FROM docs/reference/INBOX.md §3 ("Facts a condition needs from the
database") and CRADLE-DECISIONS.md #21, #31.

CEL cannot query anything, deliberately, so "the recipient is a supplier on
record" cannot be written in an expression alone. Project code declares it once:

    @fact("supplier_on_record")
    def supplier_on_record(conn, args) -> bool:
        ...  # a read-only query using the call's arguments

and a condition reads it as ``facts.supplier_on_record``. Facts are reviewed,
committed project code — never something a model writes — so generated code
still never runs in the gate.

Only the facts a condition names are computed, inside the gate's transaction,
from the call's arguments. A fact that raises is simply absent, and an absent
fact fails its condition: facts fail closed, like everything at the gate.

**What a fact reads** (CRADLE-DECISIONS.md #110). A fact computed from a column
some people cannot see says so — ``@fact("po_value", reads=("stock.cost_price",))``
— because a rule over it, tried with different numbers, would tell its author the
hidden value. A rule naming such a fact is refused for anyone whose permissions
hide one of those columns, however the rule is written (``hidden_from``).
"""

from __future__ import annotations

import logging
import re
from collections.abc import Callable, Iterable, Mapping
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from agent.authz.permissions import Permissions

log = logging.getLogger(__name__)

FactFunction = Callable[[Any, Mapping[str, Any]], Any]

_NAME = re.compile(r"^[a-z][a-z0-9_]*$")
_REFERENCE = re.compile(r"\bfacts\.([a-z][a-z0-9_]*)")
_COLUMN = re.compile(r"^[a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*$")
_FACTS: dict[str, FactFunction] = {}
_READS: dict[str, frozenset[tuple[str, str]]] = {}


def fact(name: str, *, reads: Iterable[str] = ()) -> Callable[[FactFunction], FactFunction]:
    """Declare a fact conditions can read as ``facts.<name>``. ``reads`` names the
    restrictable columns its value comes from, as ``"<resource>.<column>"``."""
    if not _NAME.match(name):
        raise ValueError(f"fact name {name!r} must be lowercase snake_case")
    if isinstance(reads, str):
        raise ValueError(f"fact {name!r}: reads is a list of columns, not one string")
    columns = tuple(reads)
    bad = [c for c in columns if not _COLUMN.match(c)]
    if bad:
        raise ValueError(f"fact {name!r} reads {', '.join(bad)}: each must be "
                         "'<resource>.<column>'")
    pairs = frozenset((resource, column) for resource, column in
                      (c.split(".", 1) for c in columns))

    def register(function: FactFunction) -> FactFunction:
        existing = _FACTS.get(name)
        if existing is not None and existing is not function:
            raise ValueError(f"fact {name!r} is declared twice")
        _FACTS[name] = function
        _READS[name] = pairs
        return function

    return register


def known_facts() -> frozenset[str]:
    return frozenset(_FACTS)


def reads(name: str) -> frozenset[str]:
    """The columns a fact declares it reads, as ``"<resource>.<column>"``."""
    return frozenset(f"{r}.{c}" for r, c in _READS.get(name, frozenset()))


def hidden_from(permissions: Permissions | None, names: Iterable[str]) -> list[str]:
    """The named facts that read a column ``permissions`` hide, sorted. Unresolved
    permissions hide every column, so then it is every fact that reads one."""
    def hidden(resource: str, column: str) -> bool:
        return permissions is None or column in permissions.denied_columns.get(
            resource, frozenset())

    return sorted(n for n in set(names) if any(hidden(r, c) for r, c in _READS.get(n, ())))



def unseeable(names: Iterable[str]) -> str:
    """Why a rule naming these facts is refused to its author."""
    named = ", ".join(f"facts.{n}" for n in sorted(names))
    return (f"the rule reads {named}, which is worked out from data you cannot see; "
            "ask someone who can see it to set this rule")

def referenced(expressions: Iterable[str]) -> set[str]:
    """The fact names a set of expressions read."""
    return {name for e in expressions for name in _REFERENCE.findall(e)}


def compute(conn: Any, names: Iterable[str], args: Mapping[str, Any]) -> dict[str, Any]:
    """The named facts for this call. One that is unknown or raises is left out,
    so the condition reading it fails."""
    values: dict[str, Any] = {}
    for name in names:
        function = _FACTS.get(name)
        if function is None:
            continue
        try:
            # A savepoint, so a fact's failed query cannot abort the gate's
            # transaction — and with it the action the gate is checking.
            with conn.transaction():
                values[name] = function(conn, args)
        except Exception:  # noqa: BLE001 — a failing fact is an absent fact
            log.exception("fact %s failed — the condition reading it fails", name)
    return values
