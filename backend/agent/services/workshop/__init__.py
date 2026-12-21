"""The workshop — customers, vehicles, bookings, jobs and estimates (AGENT.md §5).

Importing this package registers its capabilities, its case-record loaders and
the ``vehicle:service_due`` pile.
"""

from agent.services.workshop import _records  # noqa: F401 — registers loaders and piles
from agent.services.workshop.customers import (
    add_vehicle,
    create_customer,
    find_customers,
    get_customer,
    get_vehicle,
    record_service_due,
    update_customer_contact,
)
from agent.services.workshop.estimates import (
    apply_discount,
    apply_large_discount,
    create_estimate,
    get_estimate,
    list_estimates,
    price_estimate,
    raise_supplementary,
    record_customer_decision,
)
from agent.services.workshop.garages import define_garage
from agent.services.workshop.jobs import (
    assign_job,
    check_in,
    close_job,
    complete_job,
    create_booking,
    draft_job_card,
    get_job,
    list_bookings,
    list_jobs,
    promise_job,
    record_work,
)
from agent.services.workshop.labour import (
    list_labour,
    list_labour_rates,
    plan_labour,
    save_labour_operation,
    set_labour_rate,
)
from agent.services.workshop.photos import attach_photo, view_photo
from agent.services.workshop.time import clock_off, clock_on

__all__ = [
    "add_vehicle", "attach_photo", "clock_off", "clock_on", "view_photo", "apply_discount", "apply_large_discount", "assign_job", "check_in",
    "close_job", "complete_job", "create_booking", "create_customer", "create_estimate", "define_garage",
    "draft_job_card", "find_customers", "get_customer", "get_estimate", "get_job", "get_vehicle",
    "list_bookings", "list_estimates", "list_jobs", "price_estimate", "promise_job", "raise_supplementary",
    "record_customer_decision", "record_service_due", "record_work", "update_customer_contact",
    "list_labour", "list_labour_rates", "plan_labour", "save_labour_operation", "set_labour_rate",
]
