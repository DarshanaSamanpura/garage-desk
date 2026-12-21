"""The seam for reading a customer's SMS reply — installable, like Cradle's
``agent/setup_assistant.py`` and approval classifier.

DERIVED FROM AGENT.md §7 → Models (``CUSTOMER_REPLY_MODEL``) and §10. A classifier
is ``reply text -> 'yes' | 'no' | 'unclear'``; tests install a fake, otherwise
``agent/services/messaging/inbound.py`` builds the model-backed one on first use.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Literal

Verdict = Literal["yes", "no", "unclear"]
ReplyClassifier = Callable[[str], Verdict]

_classifier: ReplyClassifier | None = None


def install(classifier: ReplyClassifier | None) -> None:
    """Install the project's classifier; ``None`` goes back to the model-backed default."""
    global _classifier
    _classifier = classifier


def installed() -> ReplyClassifier | None:
    return _classifier
