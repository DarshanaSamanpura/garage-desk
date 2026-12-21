import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { fakeServer, json, renderApp, signIn } from "./server";
import type { Bottlenecks, Case, ProcessMap } from "../../src/types/process";

vi.mock("../../src/lib/sse", () => ({ streamChat: () => ({ cancel: vi.fn() }) }));

const MAP: ProcessMap = {
  nodes: [
    { id: "store", title: "Storekeeper — Colombo", seat_type: "human", layer: "business", reports_to: null, vacant: false },
    { id: "intake", title: "Intake", seat_type: "agent", layer: "business", reports_to: "store", vacant: false },
    { id: "parts", title: "Parts — Colombo", seat_type: "agent", layer: "business", reports_to: "store", vacant: false },
    { id: "ops", title: "Operations Watch", seat_type: "agent", layer: "system", reports_to: "store", vacant: false },
  ],
  edges: [
    { from: "outside", to: "intake", kind: "event", event: "job:check_in.succeeded", label: null },
    { from: "intake", to: "parts", kind: "event", event: "part_request:create.succeeded", label: "Only for the Colombo garage" },
    { from: "parts", to: "store", kind: "limit", capability: "purchase_order:draft",
      label: "A purchase order worth more than LKR 50,000 goes to the Storekeeper." },
    { from: "parts", to: "store", kind: "confirm", capability: "purchase_order:send", label: "Sending a purchase order" },
  ],
};
const LOAD: Bottlenecks = {
  piles: [{ seat: "Parts — Colombo", pile: "open_part_requests", waiting: 100, more: true, stuck: 3, oldest: "2026-10-11T05:00:00Z" },
    { seat: "Intake", pile: "unchecked", waiting: null, more: false, stuck: null, oldest: null }],
  items: [{ title: "Storekeeper — Colombo", kind: "confirmation", open: 4, overdue: 1 }],
};
const CASE: Case = {
  case: "purchase_order:po-1",
  history: [
    { case: "purchase_order:po-1", related: ["part_request:(not visible to you)"], capability: "purchase_order:draft",
      seat: "Parts — Colombo", actor_kind: "agent", item_id: null, approval_message: null, preapproved_by: null, at: "2026-10-11T11:30:00Z" },
    { case: "purchase_order:po-1", related: [], capability: "purchase_order:send", seat: "Storekeeper — Colombo",
      actor_kind: "human", item_id: "i1", approval_message: null, preapproved_by: null, at: "2026-10-11T12:00:00Z" },
  ],
  refusals: [], items: [{ id: "i1", kind: "confirmation", title: "Send purchase order po-1", state: "approved",
    waiting_on: "Storekeeper — Colombo", deadline: "2026-10-12T11:30:00Z", overdue: false }],
  working_now: [], where: { last_step: "purchase_order:send", waiting_on: [] },
};
const WATCH = ["org_process:read_map", "org_process:read_bottlenecks", "org_process:read_case", "org_agent:read_spend", "inbox:read"];

beforeEach(signIn);
afterEach(() => vi.restoreAllMocks());

describe("how work moves", () => {
  it("lays agents out in their owner's lane, in the order work flows, with badges and waiting work", async () => {
    fakeServer({ "GET /api/process/map": MAP, "GET /api/process/bottlenecks": LOAD }, WATCH);
    const { container } = renderApp("/process/map");
    const lane = await screen.findByRole("region", { name: "Lane: Storekeeper — Colombo" });
    const cards = within(lane).getAllByRole("button").map((b) => b.textContent ?? "");
    expect(cards[0]).toMatch(/^\s*Intake/);
    expect(cards[1]).toMatch(/^\s*Parts — Colombo/);
    expect(cards[1]).toMatch(/Limit: A purchase order worth more than LKR 50,000/);
    expect(cards[1]).toMatch(/Asks first: Sending a purchase order/);
    expect(await within(lane).findByText("open_part_requests: 100+ waiting, 3 stuck")).toBeInTheDocument();
    expect(within(lane).getByText("unchecked: — waiting")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("highlights a path and lists every connection as text", async () => {
    fakeServer({ "GET /api/process/map": MAP, "GET /api/process/bottlenecks": LOAD }, WATCH);
    renderApp("/process/map");
    await userEvent.click(await screen.findByRole("button", { name: /^Intake/ }));
    expect(screen.getByRole("button", { name: /^Operations Watch/ })).toHaveClass("opacity-40");
    expect(screen.getByRole("button", { name: /^Parts — Colombo/ })).not.toHaveClass("opacity-40");
    const table = screen.getByRole("table", { name: /Every connection/ });
    expect(within(table).getAllByRole("row")).toHaveLength(MAP.edges.length + 1);
    expect(within(table).getByText("outside your part of the chart")).toBeInTheDocument();
  });
});

describe("a case", () => {
  it("shows its history with agents marked, inbox approvals linked and hidden records unlinked", async () => {
    fakeServer({ "GET /api/process/cases/purchase_order%3Apo-1": CASE }, WATCH);
    const { container } = renderApp(`/process/cases/${encodeURIComponent("purchase_order:po-1")}`);
    expect(await screen.findByText("purchase_order:draft")).toBeInTheDocument();
    expect(screen.getByText("part_request:(not visible to you)").closest("a")).toBeNull();
    expect(screen.getByRole("link", { name: "request" })).toHaveAttribute("href", "/inbox/i1");
    expect(screen.getByRole("link", { name: "Send purchase order po-1" })).toHaveAttribute("href", "/inbox/i1");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("says when a step went without asking, under whose rule (Decision 102)", async () => {
    const ruled: Case = { ...CASE, history: [{ ...CASE.history[0], capability: "invoice:send_reminder",
      preapproved_by: { rule: "More than 14 days overdue, no reminder in 7 days.", set_by: "ceo@nissan.example" } }] };
    fakeServer({ "GET /api/process/cases/purchase_order%3Apo-1": ruled }, WATCH);
    renderApp(`/process/cases/${encodeURIComponent("purchase_order:po-1")}`);
    expect(await screen.findByText(/without asking, under the rule “More than 14 days overdue, no reminder in 7 days\.”, set by ceo@nissan.example/))
      .toBeInTheDocument();
  });

  it("says only 'Not found.' for a case the viewer may not read", async () => {
    fakeServer({ "GET /api/process/cases/invoice%3Ax": () => json({ detail: "case invoice:x not in your part of the chart" }, 404) }, WATCH);
    renderApp(`/process/cases/${encodeURIComponent("invoice:x")}`);
    expect(await screen.findByText("Not found.")).toBeInTheDocument();
    expect(screen.queryByText(/your part of the chart/)).not.toBeInTheDocument();
  });
});

describe("bottlenecks and spend", () => {
  it("counts to 100+, shows — for an uncounted pile, and flags overdue requests", async () => {
    fakeServer({ "GET /api/process/bottlenecks": LOAD }, WATCH);
    const { container } = renderApp("/process/bottlenecks");
    expect(await screen.findByText("100+")).toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
    expect(screen.getByText("Confirm before it acts")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("shows each agent's spend against its budget, per period, with totals", async () => {
    fakeServer({
      "GET /api/org/spend?period=day": { period: "day", seats: [{ id: "a-parts", title: "Parts — Colombo",
        spent: { calls: { amount: 52, cap: 200 } } }], totals: { calls: 52 } },
      "GET /api/org/spend?period=week": { period: "week", seats: [], totals: {} },
    }, WATCH);
    const { container } = renderApp("/org/spend");
    expect(await screen.findByText("/ 200")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Parts — Colombo/ })).toHaveAttribute("href", "/agents/a-parts");
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(screen.getByRole("tab", { name: "This week" }));
    expect(await screen.findByText("No agent spent anything this week.")).toBeInTheDocument();
  });

  it("redirects someone who may not read the map", async () => {
    fakeServer({}, []);
    renderApp("/process/map");
    expect(await screen.findByRole("heading", { name: /Good (morning|afternoon|evening)/ })).toBeInTheDocument();
  });
});
