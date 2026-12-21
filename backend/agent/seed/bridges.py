"""Bridges — weighted concept→tool edges.

DERIVED FROM AGENT.md §4 (Domain knowledge — seed) and §5 (Capabilities).

A bridge tells the agent: "when the user's message touches concept X,
tool Y is a good route." Discovery uses these to surface tools without
asking the LLM to enumerate them.

Authoring rules of thumb:
- Start a new bridge at weight 0.7. Promote to 0.85+ once you've seen
  it perform reliably in chat. Demote (or remove) bridges that misfire.
- Don't bridge a concept to a tool that doesn't exist yet. Add the tool
  first (AGENT.md §5 + agent/tools.py), then bridge.
- A concept can bridge to multiple tools — the agent uses the weights
  to rank.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class SeedBridge:
    """Weighted edge from a concept label to a tool name."""

    concept_label: str   # must match a label in concepts.py
    tool_name: str       # must match a tool registered in tools.py
    weight: float = 0.7  # 0.0–1.0; default 0.7 for new edges
    description: str = ""
    # Optional EdgeType for HippoDb's typed-edge surface. Leave None to
    # default to RELATED_TO (the legacy generic associative edge — same
    # behavior as before typed edges existed). Useful values:
    #   "PRECEDES"   — workflow step → next step
    #   "BRIDGES_TO" — concept routes to a tool (if you've added it)
    #   "GOVERNS"    — rule applies to a tool
    #   "IS_A"       — taxonomic
    # See com.hippodb.core.EdgeType for the full vocabulary.
    edge_type: str | None = None


# ── Phase 1 bridges — fill from AGENT.md §4/§5 ───────────────────────
BRIDGES: list[SeedBridge] = [
    SeedBridge(concept_label='customer', tool_name='find_customers', weight=0.85),
    SeedBridge(concept_label='customer', tool_name='create_customer', weight=0.7),
    SeedBridge(concept_label='customer', tool_name='get_customer', weight=0.75),
    SeedBridge(concept_label='vehicle', tool_name='get_vehicle', weight=0.85),
    SeedBridge(concept_label='vehicle', tool_name='add_vehicle', weight=0.7),
    SeedBridge(concept_label='service due', tool_name='record_service_due', weight=0.8),
    SeedBridge(concept_label='interval service', tool_name='record_service_due', weight=0.7),
    SeedBridge(concept_label='booking', tool_name='create_booking', weight=0.85),
    SeedBridge(concept_label='booking', tool_name='list_bookings', weight=0.75),
    SeedBridge(concept_label='job card', tool_name='get_job', weight=0.85),
    SeedBridge(concept_label='job card', tool_name='check_in', weight=0.75),
    SeedBridge(concept_label='job card', tool_name='list_jobs', weight=0.7),
    SeedBridge(concept_label='job card', tool_name='draft_job_card', weight=0.7),
    SeedBridge(concept_label='in progress', tool_name='assign_job', weight=0.7),
    SeedBridge(concept_label='in progress', tool_name='record_work', weight=0.75),
    SeedBridge(concept_label='completed', tool_name='complete_job', weight=0.75),
    SeedBridge(concept_label='closed', tool_name='close_job', weight=0.75),
    SeedBridge(concept_label='estimate', tool_name='create_estimate', weight=0.85),
    SeedBridge(concept_label='estimate', tool_name='list_estimates', weight=0.7),
    SeedBridge(concept_label='estimate', tool_name='get_estimate', weight=0.75),
    SeedBridge(concept_label='estimate', tool_name='apply_discount', weight=0.7),
    SeedBridge(concept_label='supplementary estimate', tool_name='raise_supplementary', weight=0.85),
    SeedBridge(concept_label='supplementary estimate', tool_name='price_estimate', weight=0.75),
    SeedBridge(concept_label='awaiting customer approval', tool_name='record_customer_decision', weight=0.8),
    SeedBridge(concept_label='stock item', tool_name='list_stock', weight=0.85),
    SeedBridge(concept_label='stock item', tool_name='add_stock_item', weight=0.7),
    SeedBridge(concept_label='stock item', tool_name='set_reorder_level', weight=0.7),
    SeedBridge(concept_label='part request', tool_name='request_parts', weight=0.85),
    SeedBridge(concept_label='part request', tool_name='reserve_part', weight=0.8),
    SeedBridge(concept_label='awaiting parts', tool_name='list_part_requests', weight=0.75),
    SeedBridge(concept_label='purchase order', tool_name='draft_purchase_order', weight=0.85),
    SeedBridge(concept_label='purchase order', tool_name='send_purchase_order', weight=0.75),
    SeedBridge(concept_label='purchase order', tool_name='receive_purchase_order', weight=0.75),
    SeedBridge(concept_label='purchase order', tool_name='list_purchase_orders', weight=0.7),
    SeedBridge(concept_label='parts supplier', tool_name='list_suppliers', weight=0.8),
    SeedBridge(concept_label='parts supplier', tool_name='add_supplier', weight=0.7),
    SeedBridge(concept_label='brake pads', tool_name='request_parts', weight=0.7),
    SeedBridge(concept_label='squeal when braking', tool_name='raise_supplementary', weight=0.7),
]


def all_bridges() -> list[SeedBridge]:
    """Return the seed bridge list. Stable ordering (declaration order)."""
    return list(BRIDGES)
