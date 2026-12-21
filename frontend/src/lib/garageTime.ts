// The garage's clock (AGENT.md §9, Decision 83). Every business date and time is
// Colombo's, whatever the viewer's computer is set to: a manager abroad sees and types
// the same times as the front desk. Dates and times are never read in the browser's
// own zone.

export const GARAGE_ZONE = "Asia/Colombo";

const PARTS = new Intl.DateTimeFormat("en-CA", {
  timeZone: GARAGE_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

function parts(moment: Date): Record<string, string> {
  return Object.fromEntries(PARTS.formatToParts(moment).map((p) => [p.type, p.value]));
}

/** Today in Colombo, YYYY-MM-DD. */
export function garageToday(now: Date = new Date()): string {
  const p = parts(now);
  return `${p.year}-${p.month}-${p.day}`;
}

/** An ISO moment as a datetime-local input's value, in Colombo time. */
export function garageInput(iso: string): string {
  const p = parts(new Date(iso));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** A date-only value (YYYY-MM-DD) is a calendar day, not a moment: true once it is past in Colombo. */
export function dayIsPast(dayOnly: string, now: Date = new Date()): boolean {
  return dayOnly < garageToday(now);
}

/** True for a date-only value such as a due date; false for a timestamp. */
export function isDayOnly(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}
