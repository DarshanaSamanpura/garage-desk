// Purchase orders' states in the garage's words.

import type { Tone } from "../../components/StatusChip";
import type { PurchaseOrderStatus } from "../../types/garage";

export const PO_WORDS: Record<PurchaseOrderStatus, [string, Tone]> = {
  draft: ["Draft — not sent", "attention"], sent: ["Sent", "info"], received: ["Received", "good"], cancelled: ["Cancelled", "quiet"],
};
