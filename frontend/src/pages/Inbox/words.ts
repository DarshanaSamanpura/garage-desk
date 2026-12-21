// How the inbox says things (AGENT.md §8; the reviewed design's inbox).

import type { ItemKind, ItemState } from "../../types/inbox";
import { GARAGE_ZONE } from "../../lib/garageTime";

export const KIND_WORDS: Record<ItemKind, string> = {
  beyond_limits: "Over a limit",
  confirmation: "Confirm before it acts",
  question: "Question",
  budget: "Budget",
  vacancy: "Vacant seat",
  stuck: "Stuck work",
  gap: "Something is missing",
};

/** " · reported 3 times" for a gap reported more than once (Decision 100); empty otherwise. */
export function raisedWords(times: number): string {
  return times > 1 ? ` · reported ${times} times` : "";
}

export const STATE_WORDS: Record<ItemState, string> = {
  open: "Waiting",
  approved: "Approved",
  rejected: "Rejected",
  taken_over: "Taken over",
  cancelled: "Cancelled",
};

/** "22 h left", "40 min left" or "overdue" — before it moves up the chart. */
export function dueWords(deadline: string, now: Date = new Date()): { text: string; overdue: boolean } {
  const ms = new Date(deadline).getTime() - now.getTime();
  if (ms <= 0) return { text: "overdue", overdue: true };
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return { text: `${minutes} min left`, overdue: false };
  const hours = Math.floor(minutes / 60);
  return { text: hours < 48 ? `${hours} h left` : `${Math.floor(hours / 24)} days left`, overdue: false };
}

/** "purchase_order_id" → "Purchase order id". */
export function label(key: string): string {
  const words = key.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function time(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { timeZone: GARAGE_ZONE, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
