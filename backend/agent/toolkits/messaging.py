"""Messaging tools — what Customer Comms, Customer Care and a person's assistant use
to reach customers. DERIVED FROM AGENT.md §3, §5, §8. Every send is external: an
agent's call becomes an inbox item for its supervisor, sent when approved.

A message an agent writes ends with "— <company> <garage> (written with our
assistant)" (Decision 80). The tools add it before the gate, so the person
approving sees exactly what the customer will get, and it survives approval
(which runs as the person). A person sending from the app never gets it.
"""

from __future__ import annotations

from typing import Any

from agent.services.messaging import (
    classify_reply,
    email_customer,
    list_customer_messages,
    notify_car_ready,
    receive_sms,
    sms_customer,
)
from agent.services.messaging._outgoing import ASSISTANT_MARK, assistant_signature
from agent.toolkits._paging import PAGE_NOTE
from agent.tools import CustomTool, register_tool

_EMAIL = {"type": "object", "required": ["customer_id", "subject", "body"], "properties": {
    "customer_id": {"type": "string"}, "subject": {"type": "string"}, "body": {"type": "string"},
    "job_id": {"type": "string"}}}
_SMS = {"type": "object", "required": ["customer_id", "body"], "properties": {
    "customer_id": {"type": "string"}, "body": {"type": "string"}, "job_id": {"type": "string"},
    "estimate_id": {"type": "string"}}}


def _signed(principal: Any, arguments: dict[str, Any]) -> dict[str, Any]:
    """An agent's message, ending with the assistant's signature (added once)."""
    body = str(arguments.get("body", "")).rstrip()
    if body and ASSISTANT_MARK not in body:
        signature = assistant_signature(principal, str(arguments["customer_id"]))
        body = body + "\n\n" + signature
    return {**arguments, "body": body}


MESSAGING_TOOLS = [
    CustomTool("email_customer", "Email a customer, optionally about a job — a person approves "
               "before it is sent.", email_customer, parameters=_EMAIL, arguments=_signed),
    CustomTool("sms_customer", "Text a customer, e.g. ask them to approve a priced estimate by "
               "replying YES (name the estimate).", sms_customer, parameters=_SMS,
               arguments=_signed),
    CustomTool("notify_car_ready", "Tell the customer by email that their completed car is ready "
               "for collection.", notify_car_ready),
    CustomTool("list_customer_messages", "Messages to and from customers — for a customer, job or "
               "estimate." + PAGE_NOTE, list_customer_messages),
    CustomTool("classify_reply", "Read a customer's SMS reply: yes, no or unclear. Only a 'yes' "
               "lets the estimate be approved by SMS.", classify_reply),
    CustomTool("receive_sms", "Record an SMS a customer sent (the stub's inbound side).",
               receive_sms),
]

for _tool in MESSAGING_TOOLS:
    register_tool(_tool)
