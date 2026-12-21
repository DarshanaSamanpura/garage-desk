// How the access screens say things in the garage's words (AUTHZ-FRONTEND.md §3:
// labels in the BRD's terms, capability keys as a monospace second line).

import { GARAGE_ZONE } from "../../lib/garageTime";
import type { Invitation, Predicate, RiskClass } from "../../types/authz";

/** The resource a capability acts on: `job` from `job:record_work`. */
export function resourceOf(capability: string): string {
  return capability.split(":")[0];
}

/** "supplier_bill" → "Supplier bill". */
export function resourceName(resource: string): string {
  const words = resource.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "record_work" → "record work". */
export function actionName(capability: string): string {
  return (capability.split(":")[1] ?? capability).replace(/_/g, " ");
}

export const OP_WORDS: Record<string, string> = {
  eq: "is",
  ne: "is not",
  lt: "is less than",
  lte: "is at most",
  gt: "is more than",
  gte: "is at least",
  in: "is one of",
  not_in: "is none of",
  is_null: "is empty",
  is_not_null: "is not empty",
};

export const NULL_OPS = new Set(["is_null", "is_not_null"]);
export const LIST_OPS = new Set(["in", "not_in"]);

function valueWords(value: unknown): string {
  if (Array.isArray(value)) return value.map(String).join(", ");
  return String(value);
}

/** One row condition in words: "garage is colombo". */
export function predicateSentence(p: Predicate): string {
  const op = OP_WORDS[p.op] ?? p.op;
  return NULL_OPS.has(p.op) ? `${p.field} ${op}` : `${p.field} ${op} ${valueWords(p.value)}`;
}

export const RISK_WORDS: Record<RiskClass, string> = {
  read: "reads records",
  write: "changes records",
  irreversible: "cannot be undone",
  external: "reaches outside the company",
};

/** Granting these must read as a deliberate choice (checklist C8). */
export function isGrave(risk: RiskClass | null | undefined): risk is "irreversible" | "external" {
  return risk === "irreversible" || risk === "external";
}

export function invitationState(inv: Invitation, now: Date = new Date()): string {
  if (inv.accepted_at) return "Joined";
  if (inv.revoked_at) return "Withdrawn";
  if (new Date(inv.expires_at) < now) return "Expired";
  return "Waiting — they register and confirm their email";
}

/** A capability's description is its service's docstring: drop the ``code`` marks for a person to read. */
export function plainDescription(text: string): string {
  return text.replace(/``([^`]*)``/g, "$1");
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { timeZone: GARAGE_ZONE, day: "numeric", month: "short", year: "numeric" });
}
