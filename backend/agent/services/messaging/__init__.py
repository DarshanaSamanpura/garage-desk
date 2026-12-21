"""Messaging — customers by email (local SMTP) and SMS (stub), and their replies
(AGENT.md §5, §11). Importing it registers its capabilities and the Customer
Comms piles."""

from agent.services.messaging import _records  # noqa: F401 — registers the piles
from agent.services.messaging.inbound import (
    classify_reply,
    receive_sms,
)
from agent.services.messaging.send import (
    email_customer,
    list_customer_messages,
    notify_car_ready,
    sms_customer,
)

__all__ = ["classify_reply", "email_customer",
           "list_customer_messages", "notify_car_ready", "receive_sms", "sms_customer"]
