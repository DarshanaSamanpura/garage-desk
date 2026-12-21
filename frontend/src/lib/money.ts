// Money as Garage Desk shows it (AGENT.md §8, the reviewed design: LKR, two
// decimals, right-aligned in monospace). The currency is LKR only (§2).

import { GARAGE_ZONE, isDayOnly } from "./garageTime";

const LKR = new Intl.NumberFormat("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "18,500.00"; "—" for a value that is missing or hidden from the viewer. */
export function amount(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? LKR.format(n) : "—";
}

/** "LKR 18,500.00". */
export function lkr(value: number | string | null | undefined): string {
  const text = amount(value);
  return text === "—" ? text : `LKR ${text}`;
}

// Dates and times are the garage's, in Colombo, whatever the viewer's computer is set to
// (Decision 83). A date-only value is a calendar day, so it is shown as written, never shifted.

export function day(iso: string | null | undefined): string {
  if (!iso) return "—";
  const timeZone = isDayOnly(iso) ? "UTC" : GARAGE_ZONE;
  return new Date(iso).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", timeZone });
}

export function when(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: GARAGE_ZONE });
}

/** "09:30": the time of day in Colombo. */
export function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", timeZone: GARAGE_ZONE });
}
