"""Domain concepts — seed nodes for the HippoDb fabric.

DERIVED FROM AGENT.md §4. Add concepts that represent the agent's domain
knowledge. Each concept has a label, a type, and tags.

Claude Code: don't fabricate concepts. If §4 is 🔴, ask the dev about the
domain before adding entries here.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class SeedConcept:
    label: str
    type: str  # e.g. "DOMAIN", "ENTITY", "ACTION" — define your own taxonomy in §4
    tags: tuple[str, ...] = ()
    description: str = ""
    # Alternative names for the same concept — translations, abbreviations,
    # nicknames. Populated into HippoDb's first-class ConceptNode.aliases
    # field at ingest. Identity-dedup uses these to merge cross-language /
    # cross-locale duplicates the agent might otherwise write under
    # different titles. Leave empty for monolingual single-name concepts.
    aliases: tuple[str, ...] = ()


# ── Phase 1 concept set — fill from AGENT.md §4 ──────────────────────
CONCEPTS: list[SeedConcept] = [
    # Garage Desk seed — ILLUSTRATIVE (AGENT.md §4): no manufacturer schedule,
    # parts catalogue or labour guide was used. Reviewed by the developer
    # before loading (§14 Q11).
    # ── Hubs — the records staff work with ──────────────────────────
    SeedConcept(label='customer', type='HUB', tags=('workshop', 'illustrative'),
                description='A person or business whose vehicles the garage services.'),
    SeedConcept(label='vehicle', type='HUB', tags=('workshop', 'illustrative'),
                description="A customer's car, van or truck, known by its registration.", aliases=('car', 'registration')),
    SeedConcept(label='booking', type='HUB', tags=('workshop', 'illustrative'),
                description='An appointment for a vehicle to come in, with what the customer reports.', aliases=('appointment',)),
    SeedConcept(label='job card', type='HUB', tags=('workshop', 'illustrative'),
                description='The record of one visit: complaint, work, parts, mechanic and status.', aliases=('job', 'work order')),
    SeedConcept(label='estimate', type='HUB', tags=('workshop', 'illustrative'),
                description='The price of work, shared with the customer before it is done.', aliases=('quote', 'quotation')),
    SeedConcept(label='supplementary estimate', type='HUB', tags=('workshop', 'illustrative'),
                description="Extra work found during a job, priced and waiting for the customer's yes.", aliases=('extra work', 'additional work')),
    SeedConcept(label='stock item', type='HUB', tags=('workshop', 'illustrative'),
                description='A part the garage keeps on the shelf, with its reorder level.', aliases=('part', 'spare part')),
    SeedConcept(label='part request', type='HUB', tags=('workshop', 'illustrative'),
                description='A part a job needs, reserved from stock or put on order.'),
    SeedConcept(label='purchase order', type='HUB', tags=('workshop', 'illustrative'),
                description='An order to a supplier for parts the garage is short of.', aliases=('PO',)),
    SeedConcept(label='parts supplier', type='HUB', tags=('workshop', 'illustrative'),
                description='A company the garage buys parts from.', aliases=('supplier', 'vendor')),
    SeedConcept(label='service due', type='HUB', tags=('workshop', 'illustrative'),
                description='A vehicle whose next service is due by date or mileage.', aliases=('service reminder',)),
    # ── Vehicle models serviced (illustrative) ──────────────────────
    SeedConcept(label='Nissan Sunny', type='VEHICLE_MODEL', tags=('nissan', 'illustrative'),
                description='A Nissan Sunny the company services. Illustrative — not manufacturer data.'),
    SeedConcept(label='Nissan X-Trail', type='VEHICLE_MODEL', tags=('nissan', 'illustrative'),
                description='A Nissan X-Trail the company services. Illustrative — not manufacturer data.'),
    SeedConcept(label='Nissan Navara', type='VEHICLE_MODEL', tags=('nissan', 'illustrative'),
                description='A Nissan Navara the company services. Illustrative — not manufacturer data.'),
    SeedConcept(label='Nissan Leaf', type='VEHICLE_MODEL', tags=('nissan', 'illustrative'),
                description='A Nissan Leaf the company services. Illustrative — not manufacturer data.'),
    SeedConcept(label='Nissan Patrol', type='VEHICLE_MODEL', tags=('nissan', 'illustrative'),
                description='A Nissan Patrol the company services. Illustrative — not manufacturer data.'),
    SeedConcept(label='Nissan Caravan', type='VEHICLE_MODEL', tags=('nissan', 'illustrative'),
                description='A Nissan Caravan the company services. Illustrative — not manufacturer data.'),
    SeedConcept(label='Mitsubishi Montero', type='VEHICLE_MODEL', tags=('mitsubishi', 'illustrative'),
                description='A Mitsubishi Montero the company services. Illustrative — not manufacturer data.'),
    SeedConcept(label='Mitsubishi Outlander', type='VEHICLE_MODEL', tags=('mitsubishi', 'illustrative'),
                description='A Mitsubishi Outlander the company services. Illustrative — not manufacturer data.'),
    SeedConcept(label='Mitsubishi L200', type='VEHICLE_MODEL', tags=('mitsubishi', 'illustrative'),
                description='A Mitsubishi L200 the company services. Illustrative — not manufacturer data.'),
    SeedConcept(label='Mitsubishi Lancer', type='VEHICLE_MODEL', tags=('mitsubishi', 'illustrative'),
                description='A Mitsubishi Lancer the company services. Illustrative — not manufacturer data.'),
    SeedConcept(label='Mitsubishi Attrage', type='VEHICLE_MODEL', tags=('mitsubishi', 'illustrative'),
                description='A Mitsubishi Attrage the company services. Illustrative — not manufacturer data.'),
    SeedConcept(label='Mitsubishi Pajero', type='VEHICLE_MODEL', tags=('mitsubishi', 'illustrative'),
                description='A Mitsubishi Pajero the company services. Illustrative — not manufacturer data.'),
    # ── Service types (illustrative intervals) ──────────────────────
    SeedConcept(label='interval service', type='SERVICE_TYPE', tags=('service', 'illustrative'),
                description='Routine service every 5,000 km or 6 months: oil, oil filter, checks.'),
    SeedConcept(label='10,000 km service', type='SERVICE_TYPE', tags=('service', 'illustrative'),
                description='Interval service plus air filter and a fuller inspection.'),
    SeedConcept(label='major service', type='SERVICE_TYPE', tags=('service', 'illustrative'),
                description='Around 40,000 km: filters, plugs, fluids, belts inspected.'),
    SeedConcept(label='brake service', type='SERVICE_TYPE', tags=('service', 'illustrative'),
                description='Pads, discs and brake fluid inspected or replaced.'),
    SeedConcept(label='air-con service', type='SERVICE_TYPE', tags=('service', 'illustrative'),
                description='Air-conditioning checked and regassed.'),
    SeedConcept(label='wheel alignment', type='SERVICE_TYPE', tags=('service', 'illustrative'),
                description='Steering geometry set so the vehicle tracks straight.'),
    SeedConcept(label='timing belt replacement', type='SERVICE_TYPE', tags=('service', 'illustrative'),
                description='Replacing the timing belt at its interval, often around 100,000 km.'),
    SeedConcept(label='diagnostic check', type='SERVICE_TYPE', tags=('service', 'illustrative'),
                description='Reading fault codes and testing to find the cause of a warning or symptom.'),
    # ── Labour operations (illustrative usual times) ────────────────
    SeedConcept(label='replace front brake pads', type='LABOUR_OPERATION', tags=('labour', 'illustrative'),
                description='Usually about 1.0 hours. Illustrative.'),
    SeedConcept(label='replace brake discs', type='LABOUR_OPERATION', tags=('labour', 'illustrative'),
                description='Usually about 1.5 hours. Illustrative.'),
    SeedConcept(label='oil and filter change', type='LABOUR_OPERATION', tags=('labour', 'illustrative'),
                description='Usually about 0.5 hours. Illustrative.'),
    SeedConcept(label='replace air filter', type='LABOUR_OPERATION', tags=('labour', 'illustrative'),
                description='Usually about 0.2 hours. Illustrative.'),
    SeedConcept(label='wheel alignment adjustment', type='LABOUR_OPERATION', tags=('labour', 'illustrative'),
                description='Usually about 0.8 hours. Illustrative.'),
    SeedConcept(label='replace timing belt', type='LABOUR_OPERATION', tags=('labour', 'illustrative'),
                description='Usually about 3.0 hours. Illustrative.'),
    SeedConcept(label='replace clutch', type='LABOUR_OPERATION', tags=('labour', 'illustrative'),
                description='Usually about 5.0 hours. Illustrative.'),
    SeedConcept(label='replace battery', type='LABOUR_OPERATION', tags=('labour', 'illustrative'),
                description='Usually about 0.3 hours. Illustrative.'),
    SeedConcept(label='air-con regas', type='LABOUR_OPERATION', tags=('labour', 'illustrative'),
                description='Usually about 1.0 hours. Illustrative.'),
    SeedConcept(label='diagnostic scan', type='LABOUR_OPERATION', tags=('labour', 'illustrative'),
                description='Usually about 0.5 hours. Illustrative.'),
    SeedConcept(label='replace wiper motor', type='LABOUR_OPERATION', tags=('labour', 'illustrative'),
                description='Usually about 1.0 hours. Illustrative.'),
    SeedConcept(label='coolant flush', type='LABOUR_OPERATION', tags=('labour', 'illustrative'),
                description='Usually about 0.8 hours. Illustrative.'),
    # ── Part categories ─────────────────────────────────────────────
    SeedConcept(label='brake pads', type='PART_CATEGORY', tags=('parts', 'illustrative'),
                description='Parts of the kind: brake pads.'),
    SeedConcept(label='brake discs', type='PART_CATEGORY', tags=('parts', 'illustrative'),
                description='Parts of the kind: brake discs.'),
    SeedConcept(label='engine oil', type='PART_CATEGORY', tags=('parts', 'illustrative'),
                description='Parts of the kind: engine oil.'),
    SeedConcept(label='oil filter', type='PART_CATEGORY', tags=('parts', 'illustrative'),
                description='Parts of the kind: oil filter.'),
    SeedConcept(label='air filter', type='PART_CATEGORY', tags=('parts', 'illustrative'),
                description='Parts of the kind: air filter.'),
    SeedConcept(label='cabin filter', type='PART_CATEGORY', tags=('parts', 'illustrative'),
                description='Parts of the kind: cabin filter.'),
    SeedConcept(label='timing belt', type='PART_CATEGORY', tags=('parts', 'illustrative'),
                description='Parts of the kind: timing belt.'),
    SeedConcept(label='clutch kit', type='PART_CATEGORY', tags=('parts', 'illustrative'),
                description='Parts of the kind: clutch kit.'),
    SeedConcept(label='battery', type='PART_CATEGORY', tags=('parts', 'illustrative'),
                description='Parts of the kind: battery.'),
    SeedConcept(label='wiper blades', type='PART_CATEGORY', tags=('parts', 'illustrative'),
                description='Parts of the kind: wiper blades.'),
    SeedConcept(label='spark plugs', type='PART_CATEGORY', tags=('parts', 'illustrative'),
                description='Parts of the kind: spark plugs.'),
    SeedConcept(label='coolant', type='PART_CATEGORY', tags=('parts', 'illustrative'),
                description='Parts of the kind: coolant.'),
    # ── Job states ──────────────────────────────────────────────────
    SeedConcept(label='booked', type='JOB_STATE', tags=('lifecycle', 'illustrative'),
                description='A booking waiting for the car to arrive.'),
    SeedConcept(label='open', type='JOB_STATE', tags=('lifecycle', 'illustrative'),
                description='Checked in; waiting for a mechanic.'),
    SeedConcept(label='in progress', type='JOB_STATE', tags=('lifecycle', 'illustrative'),
                description='A mechanic is working on it.'),
    SeedConcept(label='awaiting customer approval', type='JOB_STATE', tags=('lifecycle', 'illustrative'),
                description="Extra work priced and waiting for the customer's yes."),
    SeedConcept(label='awaiting parts', type='JOB_STATE', tags=('lifecycle', 'illustrative'),
                description='A part is on order before work can continue.'),
    SeedConcept(label='completed', type='JOB_STATE', tags=('lifecycle', 'illustrative'),
                description='Work done; the car is ready.'),
    SeedConcept(label='closed', type='JOB_STATE', tags=('lifecycle', 'illustrative'),
                description='Collected and finished.'),
    # ── Symptoms customers report → likely causes (illustrative) ────
    SeedConcept(label='squeal when braking', type='SYMPTOM', tags=('diagnosis', 'illustrative'),
                description='Usually worn brake pads; check pads and discs.'),
    SeedConcept(label='grinding when braking', type='SYMPTOM', tags=('diagnosis', 'illustrative'),
                description='Pads worn to the metal or scored discs; inspect urgently.'),
    SeedConcept(label='vehicle pulls to one side', type='SYMPTOM', tags=('diagnosis', 'illustrative'),
                description='Often wheel alignment or uneven tyre pressure; can be a sticking brake.'),
    SeedConcept(label='engine warning light', type='SYMPTOM', tags=('diagnosis', 'illustrative'),
                description='Run a diagnostic scan before guessing.'),
    SeedConcept(label='air-con blowing warm', type='SYMPTOM', tags=('diagnosis', 'illustrative'),
                description='Low refrigerant or a compressor fault; start with an air-con service.'),
    SeedConcept(label='clutch slipping', type='SYMPTOM', tags=('diagnosis', 'illustrative'),
                description='Worn clutch; revs rise without the car speeding up.'),
    SeedConcept(label='hard starting', type='SYMPTOM', tags=('diagnosis', 'illustrative'),
                description='Often a weak battery or starter; test the battery first.'),
    SeedConcept(label='engine overheating', type='SYMPTOM', tags=('diagnosis', 'illustrative'),
                description='Coolant level, leaks, thermostat or radiator fan.'),
    SeedConcept(label='wipers smearing', type='SYMPTOM', tags=('diagnosis', 'illustrative'),
                description='Worn wiper blades; a seized wiper motor if they stop.'),
    # ── Documents ───────────────────────────────────────────────────
    SeedConcept(label='invoice', type='DOCUMENT', tags=('accounts', 'illustrative'),
                description='The bill for a completed job; never edited once issued.'),
    SeedConcept(label='credit note', type='DOCUMENT', tags=('accounts', 'illustrative'),
                description='Corrects an issued invoice.'),
    SeedConcept(label='customer statement', type='DOCUMENT', tags=('accounts', 'illustrative'),
                description='What a customer owes across invoices.'),
    SeedConcept(label='supplier bill', type='DOCUMENT', tags=('accounts', 'illustrative'),
                description="A supplier's invoice for parts, read and matched to its purchase order."),
]


def all_concepts() -> list[SeedConcept]:
    """Return the seed concept list. Stable ordering (declaration order)."""
    return list(CONCEPTS)
