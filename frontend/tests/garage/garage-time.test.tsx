import { describe, expect, it } from "vitest";
import { dayIsPast, garageInput, garageToday, isDayOnly } from "../../src/lib/garageTime";
import { clock, day, when } from "../../src/lib/money";
import { shortDate } from "../../src/pages/Access/words";
import { time } from "../../src/pages/Inbox/words";

// Every assertion holds whatever zone the test machine is in: the garage's clock is
// Colombo's (Decision 83), never the browser's.

describe("the garage's clock", () => {
  it("knows today in Colombo, which runs 5½ hours ahead of UTC", () => {
    expect(garageToday(new Date("2026-10-12T18:29:00Z"))).toBe("2026-10-12");
    expect(garageToday(new Date("2026-10-12T18:30:00Z"))).toBe("2026-10-13");
  });

  it("pre-fills a datetime-local field in Colombo time, so saving it unchanged keeps the moment", () => {
    // 17:00 in Colombo; a London browser would have shown and re-saved 12:30
    expect(garageInput("2026-10-11T11:30:00+00:00")).toBe("2026-10-11T17:00");
    expect(garageInput("2026-10-11T17:00:00+05:30")).toBe("2026-10-11T17:00");
  });

  it("calls an invoice overdue only from the day after it falls due, in Colombo", () => {
    expect(dayIsPast("2026-10-12", new Date("2026-10-12T17:00:00Z"))).toBe(false);  // 22:30 on the 12th
    expect(dayIsPast("2026-10-12", new Date("2026-10-12T18:30:00Z"))).toBe(true);   // 00:00 on the 13th
  });

  it("shows a date-only value as the day written, and times in Colombo", () => {
    expect(isDayOnly("2026-10-12")).toBe(true);
    expect(isDayOnly("2026-10-12T09:00:00+05:30")).toBe(false);
    expect(day("2026-10-12")).toMatch(/12/);
    expect(day("2026-10-12T20:00:00Z")).toMatch(/13/);  // 01:30 on the 13th in Colombo
    expect(clock("2026-10-12T03:30:00Z")).toMatch(/09:00/);
    expect(when("2026-10-12T03:30:00Z")).toMatch(/09:00/);
  });

  it("dates inbox requests and invitations in Colombo too", () => {
    expect(time("2026-10-12T15:24:00Z")).toMatch(/20:54|08:54 PM/);
    expect(time("2026-10-12T20:00:00Z")).toMatch(/13/);
    expect(shortDate("2026-10-12T20:00:00Z")).toMatch(/13/);
  });
});
