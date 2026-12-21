// Words for an agent seat's stop and activity (Decision 101), and its corrections (Decision 102).

import { when } from "../../lib/money";
import type { RiskClass } from "../../types/authz";
import type { AgentActivityDay, AgentCorrection, AgentStop, RunOutcome, RunTrigger } from "../../types/org";

/** "Stopped by nimal@… on 18 Oct, 10:30: sending duplicate reminders." */
export function stopWords(stop: AgentStop): string {
  const who = stop.by ?? "Garage Desk (too many changes at once)";
  const what = stop.scope === "tenant" ? "Every agent in the company was stopped" : "Stopped";
  return `${what} by ${who} on ${when(stop.at)}${stop.reason ? `: ${stop.reason}` : ""}.`;
}

export const TRIGGER_WORDS: Record<RunTrigger, string> = {
  event: "events", schedule: "schedule", sweep: "rechecks", chat: "chat",
};
export const OUTCOME_WORDS: Record<RunOutcome, string> = {
  done: "done", failed: "failed", timed_out: "timed out", refused: "refused",
};

export const tokens = (u: { tokens_in: number; tokens_out: number }): number => u.tokens_in + u.tokens_out;

/** One line per day: how often it ran, what woke it, what failed, and the model use. */
export interface DayLine { day: string; runs: number; failed: number; tokens: number; woke: string }

export function dayLines(rows: AgentActivityDay[]): DayLine[] {
  const days = new Map<string, AgentActivityDay[]>();
  for (const row of rows) days.set(row.day, [...(days.get(row.day) ?? []), row]);
  return [...days.entries()].map(([day, parts]) => ({
    day,
    runs: parts.reduce((n, p) => n + p.runs, 0),
    failed: parts.reduce((n, p) => n + p.failed + p.timed_out, 0),
    tokens: parts.reduce((n, p) => n + tokens(p), 0),
    woke: parts.map((p) => `${p.runs} ${TRIGGER_WORDS[p.trigger]}`).join(" · "),
  }));
}

/** The Screen Assistant's forms and their fields, as the price dialog names them
 * (agent/screens/estimates.py, Decision 106). */
const FORMS: Record<string, string> = { estimate_price: "Price an estimate", estimate_new: "Add an estimate" };
const FORM_FIELDS: Record<string, string> = { work: "The work", labour: "Labour", other: "Parts and other" };

/** What was corrected: the action an agent proposed, or the form the Screen Assistant filled. */
export function correctionSubject(c: AgentCorrection, words: (k: string) => string): string {
  if (c.capability) return words(c.capability);
  const form = c.form_id ? FORMS[c.form_id] ?? c.form_id : "a form";
  return `${form}, filled in the Assistant panel`;
}

/** A changed field as a person reads it: a form's field by its label, an argument as named. */
export function fieldWords(c: AgentCorrection, field: string): string {
  return c.form_id ? FORM_FIELDS[field] ?? field : field;
}

/** Whether a correction is taught: kept only, being taught, taught, or withdrawn. */
export function correctionState(c: AgentCorrection): string {
  if (c.withdrawn_at) return `Withdrawn ${when(c.withdrawn_at)}`;
  if (!c.teach) return "Kept, not taught";
  return c.taught_at ? "Taught" : "Being taught";
}

/** An argument's value as a person reads it; a list or a record as JSON. */
export function shownValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "(empty)";
  return typeof value === "object" ? JSON.stringify(value, null, 2) : String(value);
}

/** How an action asks when nothing pre-approves it: by its risk, and whether a rule may cover it. */
export function askingWords(asking: { risk_class: RiskClass | null; preauthorizable: boolean } | undefined,
  limited: boolean): string {
  if (!asking || asking.risk_class === null) return "Always asks a person.";
  if (asking.risk_class === "irreversible") return "Always asks a person: it can't be undone.";
  if (asking.risk_class === "external") {
    return asking.preauthorizable ? "Asks a person first." : "Always asks a person: Garage Desk's rule.";
  }
  return limited ? "Goes ahead on its own, within its limit." : "Goes ahead on its own.";
}
