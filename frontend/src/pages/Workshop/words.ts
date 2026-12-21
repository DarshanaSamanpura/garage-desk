// The workshop's states in the garage's words, each with how loudly to show it.

import type { Tone } from "../../components/StatusChip";
import { garageToday } from "../../lib/garageTime";
import type { Estimate, EstimateStatus, JobStatus, PartRequestStatus } from "../../types/garage";

export const JOB_WORDS: Record<JobStatus, [string, Tone]> = {
  open: ["Checked in", "attention"],
  in_progress: ["In the workshop", "info"],
  completed: ["Ready for collection", "good"],
  closed: ["Closed", "quiet"],
};

export const ESTIMATE_WORDS: Record<EstimateStatus, [string, Tone]> = {
  draft: ["Not priced yet", "attention"],
  awaiting_customer: ["Waiting on the customer's yes", "attention"],
  approved: ["Approved", "good"],
  declined: ["Declined", "bad"],
};

export const PART_WORDS: Record<PartRequestStatus, [string, Tone]> = {
  requested: ["Asked for", "attention"],
  reserved: ["Reserved", "good"],
  on_order: ["On order", "info"],
  issued: ["Issued", "quiet"],
  cancelled: ["Cancelled", "quiet"],
};

/** Today as YYYY-MM-DD in Colombo, the garage day, whatever the viewer's own calendar says. */
export function today(): string {
  return garageToday();
}

/** What an estimate is worth after its discount; null where the amount is hidden or unset. */
export function netOf(e: Estimate): number | null {
  if (e.amount === null || e.amount === undefined) return null;
  return e.amount * (1 - (e.discount_pct ?? 0) / 100);
}

/** Promised and not yet done — the board marks these late. */
export function isLate(job: { promised_at: string | null; status: JobStatus }, now: Date = new Date()): boolean {
  return !!job.promised_at && (job.status === "open" || job.status === "in_progress") && new Date(job.promised_at) < now;
}

/** Labour as the form holds it: codes in the order ticked, as text ("BRK-01, SCN-01"). */
export const codesOf = (text: string): string[] =>
  [...new Set(text.split(/[\s,;]+/).map((c) => c.trim().toUpperCase()).filter(Boolean))];
