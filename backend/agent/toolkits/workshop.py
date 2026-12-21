"""Workshop tools — what an agent or a person's assistant may do at the front desk
and in the workshop. DERIVED FROM AGENT.md §5.

Each tool's handler is the capability itself, so an agent is offered a tool only
if its seat holds that capability, and every call goes through the gate.
Descriptions use the words staff use, because discovery finds tools by them.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from agent.authz import Principal
from agent.runtime.tools import input_schema
from agent.services.workshop import (
    add_vehicle,
    apply_discount,
    apply_large_discount,
    assign_job,
    check_in,
    close_job,
    complete_job,
    create_booking,
    create_customer,
    create_estimate,
    draft_job_card,
    find_customers,
    get_customer,
    get_estimate,
    get_job,
    get_vehicle,
    list_bookings,
    list_estimates,
    list_jobs,
    list_labour,
    list_labour_rates,
    plan_labour,
    price_estimate,
    promise_job,
    raise_supplementary,
    record_customer_decision,
    record_service_due,
    record_work,
    update_customer_contact,
)
from agent.toolkits._paging import PAGE_NOTE
from agent.tools import CustomTool, register_tool


def _screen_only(handler: Callable[..., object]) -> dict[str, Any]:
    """The handler's schema without ``fill_id``: a Screen Assistant's fill is reported by the
    person's own save, from the screen, never by an agent (Decision 107)."""
    schema = input_schema(handler)
    return {**schema, "properties": {k: v for k, v in schema["properties"].items() if k != "fill_id"},
            "required": [r for r in schema["required"] if r != "fill_id"]}


def _no_fill(principal: Principal, arguments: dict[str, Any]) -> dict[str, Any]:
    """An agent's arguments, with any ``fill_id`` the model sent anyway dropped."""
    return {k: v for k, v in arguments.items() if k != "fill_id"}

WORKSHOP_TOOLS = [
    CustomTool("find_customers", "Find customers by name, phone number or a vehicle's "
               "registration." + PAGE_NOTE, find_customers),
    CustomTool("get_customer", "A customer's details and their vehicles.", get_customer),
    CustomTool("create_customer", "Register a new customer: name, phone, email; a company "
               "role also names the garage.", create_customer),
    CustomTool("update_customer_contact", "Change a customer's phone, email or address.",
               update_customer_contact),
    CustomTool("add_vehicle", "Add a vehicle to a customer by registration, make and model.",
               add_vehicle),
    CustomTool("get_vehicle", "A vehicle and its service history — every job it has had.",
               get_vehicle),
    CustomTool("record_service_due", "Record a vehicle's mileage and when its next service is "
               "due (date YYYY-MM-DD and/or km).", record_service_due),
    CustomTool("create_booking", "Book a vehicle in for a date and time, with what the customer "
               "reports. Give the garage's local time (Asia/Colombo) with no offset, e.g. "
               "2026-10-13T09:00.", create_booking),
    CustomTool("list_bookings", "Bookings still to arrive, for one day (YYYY-MM-DD, the date in "
               "Colombo) or from today on." + PAGE_NOTE,
               list_bookings),
    CustomTool("check_in", "The car has arrived: open its job card (from its booking, or a "
               "walk-in), with the mileage in.", check_in),
    CustomTool("get_job", "A job card: vehicle, complaint, notes, mechanic, status and the "
               "work recorded so far.", get_job),
    CustomTool("list_jobs", "The jobs board — every job not closed, or those in one status "
               "(open, in_progress, completed, closed)." + PAGE_NOTE, list_jobs),
    CustomTool("draft_job_card", "Write a job card's working notes — what to check and do, "
               "from the complaint and the vehicle's history.", draft_job_card),
    CustomTool("assign_job", "Give a job to a mechanic.", assign_job),
    CustomTool("promise_job", "Set or change when the customer was told their car would be "
               "ready: the garage's local time (Asia/Colombo) with no offset, e.g. 2026-10-11T17:00.",
               promise_job),
    CustomTool("record_work", "Record labour done, a part fitted, or a note on a job. Extra "
               "work needs the customer's approval first.", record_work),
    CustomTool("complete_job", "Mark a job's work done — the car is ready.", complete_job),
    CustomTool("close_job", "Close a job once the customer has collected the car.", close_job),
    CustomTool("get_estimate", "One estimate by its id, with the job's customer and vehicle.",
               get_estimate),
    CustomTool("list_estimates", "The estimates on a job, with their status.", list_estimates),
    CustomTool("create_estimate", "Price a job as booked — the initial estimate: labour as "
               "codes from the standard labour list (each priced at the garage's hourly rate) "
               "plus an amount for parts and other work.", create_estimate,
               parameters=_screen_only(create_estimate), arguments=_no_fill),
    CustomTool("raise_supplementary", "Report extra work found on a job (no price — an "
               "advisor prices it and the customer approves it).", raise_supplementary),
    CustomTool("price_estimate", "Put a price on an estimate so it can go to the customer: "
               "labour as codes from the standard labour list (each priced at the garage's "
               "hourly rate) plus an amount for parts and other work.", price_estimate,
               parameters=_screen_only(price_estimate), arguments=_no_fill),
    CustomTool("list_labour", "The standard labour list: each operation's code, name and "
               "standard hours — the labour a job card plans and an estimate prices. Search by "
               "code or name (e.g. brake, oil)." + PAGE_NOTE, list_labour),
    CustomTool("list_labour_rates", "Each garage's hourly labour rate, which an estimate's "
               "labour is priced at (none until the Garage Manager sets it)." + PAGE_NOTE,
               list_labour_rates),
    CustomTool("plan_labour", "Set a job card's planned labour: the codes, from the standard "
               "labour list, of the operations the job is expected to need. Replaces what was "
               "planned. Use only codes list_labour returned; never invent one.", plan_labour),
    CustomTool("apply_discount", "Give a discount of up to 10% on an estimate.",
               apply_discount),
    CustomTool("apply_large_discount", "Give a discount above 10% on an estimate.",
               apply_large_discount),
    CustomTool("record_customer_decision", "Record the customer's yes or no to an estimate "
               "and how it came (sms or advisor).", record_customer_decision),
]

for _tool in WORKSHOP_TOOLS:
    register_tool(_tool)
