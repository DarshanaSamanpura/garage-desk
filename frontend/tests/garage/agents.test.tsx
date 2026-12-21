import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { fakeServer, json, page, renderApp, signIn, type Call } from "./server";
import type { AgentCorrection, AgentRun, AgentSeat, AgentSeatActivity, AgentSeatDetail, Position, Schedule } from "../../src/types/org";

const stream = vi.hoisted(() => vi.fn());
vi.mock("../../src/lib/sse", () => ({ streamChat: stream }));

const SEAT: AgentSeat = {
  id: "a-parts", title: "Parts — Colombo", reports_to: "seat-1", agent_id: "ag-1", fabric_name: "f", layer: "business",
  description: "Check stock, reserve it, draft purchase orders.", delegated: ["purchase_order:draft", "stock:reserve"],
  limits: { "purchase_order:draft": { condition: "facts.po_value <= 50000",
    description: "A purchase order worth more than LKR 50,000 goes to the Storekeeper." } },
  stopped: false, memory: null,
};
const DETAIL: AgentSeatDetail = {
  ...SEAT, preauthorized: {}, asking: { "purchase_order:draft": { risk_class: "write", preauthorizable: false },
    "stock:reserve": { risk_class: "write", preauthorizable: false } }, effective: ["purchase_order:draft"], delegable: ["purchase_order:draft", "stock:reserve", "purchase_order:send"],
  budgets: [{ metric: "calls", period: "day", cap: 200, warn_at: 0.8, spent: 52 }],
  subscriptions: [{ event_key: "part_request:create.succeeded", filter: 'event.garage == "colombo"',
    filter_description: "Only for the Colombo garage", pile: null, stuck_after_hours: null }],
  subscribable: ["part_request:create.succeeded", "supplier_bill:upload.succeeded"], piles: [],
  event_descriptions: { "part_request:create.succeeded": "someone asks for parts for a job",
    "supplier_bill:upload.succeeded": "a supplier bill is uploaded" },
  compute_at_cap: null, compute_at_cap_effective: "measure", stop: null,
};
const SCHEDULE: Schedule = { id: "s1", seat_id: "a-parts", instruction: "Check stock against reorder levels.",
  rrule: "FREQ=DAILY;BYHOUR=17;BYMINUTE=0", at: null, timezone: "Asia/Colombo",
  description: "every day at 17:00 (Asia/Colombo)", next_runs: ["2026-10-11T11:30:00Z"],
  next_runs_local: ["2026-10-11T17:00:00+05:30"], last_run_at: null, created_by: "u1" };
const CHART: Position[] = [
  { id: "seat-1", title: "Storekeeper — Colombo", description: null, template_ref: null, reports_to: null, retired_at: null,
    seat_type: "human", layer: "business", holders: [], vacant: false, items_go_to: null, system_administrator: false },
  { id: "seat-2", title: "Garage Manager — Colombo", description: null, template_ref: null, reports_to: null, retired_at: null,
    seat_type: "human", layer: "business", holders: [], vacant: false, items_go_to: null, system_administrator: false },
];
const MANAGER = ["org_agent:list", "org_agent:read", "org_agent:create", "org_agent:chat", "org_agent:converse",
  "org_agent:delegate", "org_agent:revoke", "org_agent:set_condition", "org_agent:subscribe", "org_agent:unsubscribe",
  "org_agent:set_budget", "org_agent:set_deadline", "org_agent:move", "org_agent:preview_move", "org_agent:retire",
  "org_agent:set_description", "org_schedule:list", "org_schedule:create", "org_schedule:delete", "org_chart:read"];

function routes(extra: Record<string, unknown> = {}) {
  return { "GET /api/org/agents": [SEAT], "GET /api/org/agents/a-parts": DETAIL, "GET /api/org/chart": CHART,
    "GET /api/org/agents/a-parts/schedules": [SCHEDULE], "GET /api/org/setup-assistant": { installed: true }, ...extra };
}
const sent = (calls: Call[], method: string) => calls.filter((c) => c.method === method && c.path.startsWith("/api/org/agents/a-parts"));
const entitlementFetches = (calls: Call[]) => calls.filter((c) => c.path === "/api/me/entitlements").length;

beforeEach(() => {
  signIn();
  stream.mockReset();
  stream.mockReturnValue({ cancel: vi.fn() });
});
afterEach(() => vi.restoreAllMocks());

describe("my agents", () => {
  it("shows what the agent is told, as written, only to those who may read it", async () => {
    const told = { authority: "- draft_purchase_order: Draft a purchase order.\n  Limit: Purchase orders up to LKR 50,000; a larger one goes to your supervisor.",
      open_loops: "Nothing is waiting on anyone." };
    fakeServer(routes({ "GET /api/org/agents/a-parts/briefing": told }), [...MANAGER, "org_agent:read_briefing"]);
    const { container } = renderApp("/agents/a-parts");
    const section = await screen.findByRole("region", { name: "What it is told" });
    expect(await within(section).findByText(/Limit: Purchase orders up to LKR 50,000/)).toBeInTheDocument();
    expect(within(section).getByText("Nothing is waiting on anyone.")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("leaves out what the agent is told without the capability", async () => {
    fakeServer(routes(), MANAGER);
    renderApp("/agents/a-parts");
    expect(await screen.findByRole("region", { name: /Its job/ })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "What it is told" })).not.toBeInTheDocument();
  });

  it("lists agents with limits as sentences, the rule behind a disclosure", async () => {
    fakeServer(routes(), MANAGER);
    const { container } = renderApp("/agents");
    expect(await screen.findByText("A purchase order worth more than LKR 50,000 goes to the Storekeeper.")).toBeInTheDocument();
    expect(screen.getByText("The rule that runs")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Talk to it" })).toHaveAttribute("href", "/agents/a-parts/talk");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("names a new agent, then opens the setup conversation", async () => {
    const calls = fakeServer(routes({ "POST /api/org/agents": { ...SEAT, id: "a-new", title: "Kumari's assistant" },
      "GET /api/org/agents/a-new": { ...DETAIL, id: "a-new", title: "Kumari's assistant", delegated: [], subscriptions: [] } }), MANAGER);
    renderApp("/agents");
    await userEvent.click(await screen.findByRole("button", { name: "New agent…" }));
    await userEvent.type(screen.getByLabelText("Name"), "Kumari's assistant");
    await userEvent.click(screen.getByRole("button", { name: "Name it and set it up" }));
    expect(await screen.findByText(/What should Kumari's assistant do for you/)).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST" && c.path === "/api/org/agents")?.body)
      .toEqual({ title: "Kumari's assistant", layer: "business" });
  });
});

describe("the agent page", () => {
  it("shows what it may do, flags what is not usable now, and passes axe", async () => {
    fakeServer(routes(), MANAGER);
    const { container } = renderApp("/agents/a-parts");
    expect(await screen.findByText("Not usable now — the seat above no longer holds it.")).toBeInTheDocument();
    expect(screen.getByText("Only for the Colombo garage")).toBeInTheDocument();
    expect(screen.getByText(/When someone asks for parts for a job/)).toBeInTheDocument();
    expect(screen.getByText("52 / 200")).toBeInTheDocument();
    expect(await screen.findByText(/every day at 17:00/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("shows what it remembers, and saves an edit for whoever manages it (Decision 108)", async () => {
    const memory = { remember: "- How each supplier behaves.", never_remember: "- Prices.", link_to: "", look_first: "" };
    const calls = fakeServer(routes({ "GET /api/org/agents/a-parts": { ...DETAIL, memory },
      "PUT /api/org/agents/a-parts/memory": { id: "a-parts", memory: { ...memory, look_first: "- Recall delays." } } }),
    [...MANAGER, "org_agent:set_memory", "org_agent:draft_memory"]);
    const { container } = renderApp("/agents/a-parts");
    const section = await screen.findByRole("region", { name: "What it remembers" });
    expect(within(section).getByLabelText("Remember")).toHaveValue("- How each supplier behaves.");
    await userEvent.type(within(section).getByLabelText("Look first"), "- Recall delays.");
    await userEvent.click(within(section).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(sent(calls, "PUT")[0]?.body).toEqual({ ...memory, look_first: "- Recall delays." }));
    expect(within(section).getByRole("button", { name: "Suggest" })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("shows memory read-only, and that none is agreed, to someone who may not set it", async () => {
    fakeServer(routes(), MANAGER);
    renderApp("/agents/a-parts");
    const section = await screen.findByRole("region", { name: "What it remembers" });
    expect(within(section).getByText(/No memory instructions are agreed yet/)).toBeInTheDocument();
    expect(within(section).getByLabelText("Remember")).toHaveAttribute("readonly");
    expect(within(section).queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });

  it("takes away a delegation and refreshes entitlements", async () => {
    const calls = fakeServer(routes({
      "DELETE /api/org/agents/a-parts/delegations/stock%3Areserve": () => json(null, 204) }), MANAGER);
    renderApp("/agents/a-parts");
    await screen.findByText(/Not usable now/);
    const before = entitlementFetches(calls);
    await userEvent.click(screen.getByRole("button", { name: "Take away stock:reserve" }));
    await waitFor(() => expect(sent(calls, "DELETE")).toHaveLength(1));
    await waitFor(() => expect(entitlementFetches(calls)).toBeGreaterThan(before));
  });

  it("gives more from what is delegable, and shows a refusal verbatim with the dialog open", async () => {
    const reason = "cannot delegate purchase_order:send: your seat may not pre-authorize it";
    fakeServer(routes({ "PUT /api/org/agents/a-parts/delegations/purchase_order%3Asend": () => json({ detail: reason }, 403) }), MANAGER);
    renderApp("/agents/a-parts");
    await userEvent.click(await screen.findByRole("button", { name: "Give it more…" }));
    const select = screen.getByLabelText("Capability");
    expect(within(select).getAllByRole("option")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Give it" }));
    expect(await screen.findByText(reason)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Give it more" })).toBeInTheDocument();
  });

  it("sets a limit as a sentence and the rule that runs", async () => {
    const calls = fakeServer(routes({ "PUT /api/org/agents/a-parts/delegations/stock%3Areserve/condition": {} }), MANAGER);
    renderApp("/agents/a-parts");
    await screen.findByText(/Not usable now/);
    await userEvent.click(screen.getAllByRole("button", { name: "Add a limit" })[0]);
    await userEvent.type(screen.getByLabelText("In words"), "At most 10 at a time.");
    await userEvent.type(screen.getByLabelText("The rule that runs"), "facts.quantity <= 10");
    await userEvent.click(screen.getByRole("button", { name: "Save the limit" }));
    await waitFor(() => expect(sent(calls, "PUT")).toHaveLength(1));
    expect(sent(calls, "PUT")[0].body).toEqual({ condition: "facts.quantity <= 10", description: "At most 10 at a time." });
  });

  it("wakes it on an event chosen in words", async () => {
    const calls = fakeServer(routes({ "POST /api/org/agents/a-parts/subscriptions": {} }), MANAGER);
    renderApp("/agents/a-parts");
    await userEvent.click(await screen.findByRole("button", { name: "Wake it when…" }));
    expect(screen.getByRole("option", { name: "a supplier bill is uploaded" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Wake it" }));
    await waitFor(() => expect(sent(calls, "POST")).toHaveLength(1));
    expect(sent(calls, "POST")[0].body).toEqual({ event_key: "supplier_bill:upload.succeeded", filter: null,
      filter_description: null, pile: null, stuck_after_hours: null });
  });

  it("adds a weekly schedule in the garage's time zone, and deletes after confirming", async () => {
    const calls = fakeServer(routes({ "POST /api/org/agents/a-parts/schedules": SCHEDULE,
      "DELETE /api/org/agents/a-parts/schedules/s1": () => json(null, 204) }), MANAGER);
    renderApp("/agents/a-parts");
    await userEvent.click(await screen.findByRole("button", { name: "Add a schedule…" }));
    await userEvent.type(screen.getByLabelText("What it does then"), "Send me jobs waiting on customers.");
    await userEvent.click(screen.getByRole("button", { name: "Add the schedule" }));
    await waitFor(() => expect(sent(calls, "POST")).toHaveLength(1));
    expect(sent(calls, "POST")[0].body).toEqual({ instruction: "Send me jobs waiting on customers.",
      rrule: "FREQ=WEEKLY;BYDAY=MO;BYHOUR=8;BYMINUTE=0", timezone: "Asia/Colombo" });
    await userEvent.click(screen.getByRole("button", { name: "Delete…" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete it" }));
    await waitFor(() => expect(sent(calls, "DELETE")).toHaveLength(1));
  });

  it("shows what a move would lose before confirming it", async () => {
    const calls = fakeServer(routes({
      "GET /api/org/agents/a-parts/move-preview?reports_to=seat-2": { id: "a-parts", reports_to: "seat-2", would_lose: ["stock:reserve"] },
      "POST /api/org/agents/a-parts/move": { id: "a-parts", reports_to: "seat-2", lost: ["stock:reserve"] } }), MANAGER);
    renderApp("/agents/a-parts");
    await userEvent.click(await screen.findByRole("button", { name: "Move beneath another seat…" }));
    await userEvent.selectOptions(screen.getByLabelText("Beneath"), "seat-2");
    expect(await screen.findByText(/It would lose what the new seat above cannot give/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Move and lose 1" }));
    await waitFor(() => expect(calls.find((c) => c.path.endsWith("/move"))?.body).toEqual({ reports_to: "seat-2" }));
  });
});

describe("talking to an agent", () => {
  it("opens where scrollIntoView returns a Promise, as in current browsers", async () => {
    // jsdom has no scrollIntoView; Chromium's returns a Promise, which an effect must not return
    Element.prototype.scrollIntoView = vi.fn(() => Promise.resolve()) as unknown as Element["scrollIntoView"];
    try {
      fakeServer(routes(), MANAGER);
      renderApp("/agents/a-parts/talk");
      expect(await screen.findByLabelText("Message to Parts — Colombo")).toBeInTheDocument();
      expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    } finally {
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    }
  });

  it("streams to the agent seat and shows a refusal as the server said it", async () => {
    stream.mockImplementation((_t: string, _c: string, h: { onError: (m: string) => void }) => {
      h.onError("this agent's seat is vacant");
      return { cancel: vi.fn() };
    });
    fakeServer(routes(), MANAGER);
    renderApp("/agents/a-parts/talk");
    await userEvent.type(await screen.findByLabelText("Message to Parts — Colombo"), "Anything low?");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(stream).toHaveBeenCalledWith("tok", "Anything low?", expect.any(Object), { agentSeatId: "a-parts" });
    expect(await screen.findByRole("alert")).toHaveTextContent("this agent's seat is vacant");
  });

  it("shows the agent's Markdown formatted and the person's words as typed (Decision 96)", async () => {
    stream.mockImplementation((_t: string, _c: string, h: { onChunk: (s: string) => void; onComplete: () => void }) => {
      h.onChunk("**Low stock**\n\n| Part | Left |\n|---|---|\n| BP-100 | 2 |");
      h.onComplete();
      return { cancel: vi.fn() };
    });
    fakeServer(routes(), MANAGER);
    renderApp("/agents/a-parts/talk");
    await userEvent.type(await screen.findByLabelText("Message to Parts — Colombo"), "**what** is low?");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    const table = await screen.findByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Part" })).toBeInTheDocument();
    expect(within(table).getByRole("cell", { name: "BP-100" })).toBeInTheDocument();
    expect(screen.getByText("Low stock").tagName).toBe("STRONG");
    expect(screen.getByText("**what** is low?")).toBeInTheDocument();
  });
});

describe("setting up by conversation", () => {
  const PROPOSAL = { kind: "delegate", capabilities: ["supplier_bill:read"] };

  it("applies nothing until Apply, then applies the accepted proposals", async () => {
    const calls = fakeServer(routes({
      "POST /api/org/agents/a-parts/conversation": { text: "Here's the first part.", suggestions: ["Also read bills"], proposal: PROPOSAL },
      "PUT /api/org/agents/a-parts/delegations/supplier_bill%3Aread": () => json(null, 204),
    }), MANAGER);
    const { container } = renderApp("/agents/a-parts/setup");
    expect(await screen.findByRole("region", { name: "How it works now" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Your reply to the assistant"), "Let it read supplier bills.");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    const proposal = await screen.findByRole("region", { name: "Proposal" });
    expect(within(proposal).getByText("May now: supplier_bill:read")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(within(proposal).getByRole("button", { name: "Looks right" }));
    await userEvent.click(screen.getByRole("button", { name: "Review and apply…" }));
    expect(sent(calls, "PUT")).toHaveLength(0);
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("Applied 1 of 1.")).toBeInTheDocument();
    expect(sent(calls, "PUT")).toHaveLength(1);
  });

  it("sends what was accepted as pending, and a dropped card stops being pending", async () => {
    const replies = [{ text: "Here it is.", suggestions: [], proposal: PROPOSAL }, { text: "Anything else?", suggestions: [], proposal: null }];
    const calls = fakeServer(routes({
      "POST /api/org/agents/a-parts/conversation": () => json(replies.shift() ?? replies[0]),
    }), MANAGER);
    renderApp("/agents/a-parts/setup");
    await userEvent.type(await screen.findByLabelText("Your reply to the assistant"), "Let it read supplier bills.");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await userEvent.click(await screen.findByRole("button", { name: "Looks right" }));
    const posts = () => calls.filter((c) => c.method === "POST" && c.path === "/api/org/agents/a-parts/conversation")
      .map((c) => c.body as { turns: { speaker: string; text: string }[]; pending?: unknown[] });
    expect(posts()[0].pending).toBeUndefined();                          // nothing accepted yet
    await userEvent.type(screen.getByLabelText("Your reply to the assistant"), "What else?");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("Anything else?");
    expect(posts().at(-1)?.pending).toEqual([PROPOSAL]);
    expect(posts().at(-1)?.turns.at(-1)).toEqual({ speaker: "person", text: "What else?" });   // sent as typed
    await userEvent.click(within(screen.getByRole("complementary", { name: "Agreed so far" })).getByRole("button", { name: "Drop" }));
    await userEvent.type(screen.getByLabelText("Your reply to the assistant"), "Actually no.");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(posts()).toHaveLength(3));
    expect(posts()[2].pending).toBeUndefined();
  });

  it("says what applied when the server refuses one", async () => {
    const reason = "cannot delegate supplier_bill:read: the seat above does not hold it";
    fakeServer(routes({
      "POST /api/org/agents/a-parts/conversation": { text: "OK.", suggestions: [], proposal: PROPOSAL },
      "PUT /api/org/agents/a-parts/delegations/supplier_bill%3Aread": () => json({ detail: reason }, 403),
    }), MANAGER);
    renderApp("/agents/a-parts/setup");
    await userEvent.type(await screen.findByLabelText("Your reply to the assistant"), "Read bills.");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await userEvent.click(await screen.findByRole("button", { name: "Looks right" }));
    await userEvent.click(screen.getByRole("button", { name: "Review and apply…" }));
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("Applied 0 of 1.")).toBeInTheDocument();
    expect(screen.getByText(reason)).toBeInTheDocument();
  });

  it("offers the seat page when no assistant is installed", async () => {
    fakeServer(routes({ "GET /api/org/setup-assistant": { installed: false } }), MANAGER);
    renderApp("/agents/a-parts/setup");
    expect(await screen.findByRole("link", { name: "Open the agent's page" })).toHaveAttribute("href", "/agents/a-parts");
  });

  it("offers the seat page on a 409 assistant_not_installed", async () => {
    fakeServer(routes({ "POST /api/org/agents/a-parts/conversation":
      () => json({ detail: "no setup assistant is installed", code: "assistant_not_installed" }, 409) }), MANAGER);
    renderApp("/agents/a-parts/setup");
    await userEvent.type(await screen.findByLabelText("Your reply to the assistant"), "hi");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("link", { name: "Open the agent's page" })).toBeInTheDocument();
  });
});

describe("stopping and watching an agent (Decision 101)", () => {
  const CONTROL = [...MANAGER, "org_agent:stop", "org_agent:resume", "org_agent:read_activity", "org_agent:list_runs"];
  const STOPPED: AgentSeatDetail = { ...DETAIL, stopped: true,
    stop: { scope: "seat", reason: "sending duplicate reminders", by: "nimal@garage.example", at: "2026-10-18T05:00:00Z" } };
  const ACTIVITY: AgentSeatActivity = { seat_id: "a-parts", days: 7, since: "2026-10-12", by_day: [
    { day: "2026-10-18", trigger: "event", runs: 3, failed: 1, timed_out: 0, refused: 0,
      llm_rounds: 6, tokens_in: 1000, tokens_out: 200, tool_calls: 4, writes: 2 },
    { day: "2026-10-18", trigger: "sweep", runs: 40, failed: 0, timed_out: 0, refused: 0,
      llm_rounds: 40, tokens_in: 8000, tokens_out: 800, tool_calls: 40, writes: 0 }], by_person: [] };
  const RUN: AgentRun = { id: "r1", trigger: "sweep", event_key: null, case_ref: "part_request:pr-7", correlation_id: null,
    started_at: "2026-10-18T04:00:00Z", finished_at: "2026-10-18T04:00:09Z", outcome: "refused", refused_why: "stopped",
    llm_rounds: 0, tokens_in: 0, tokens_out: 0, tool_calls: 0, writes: 0 };
  const watched = (extra: Record<string, unknown> = {}) => routes({
    "GET /api/org/agents/a-parts/activity?days=7": ACTIVITY,
    "GET /api/org/agents/a-parts/runs": page([RUN]), ...extra });

  it("says it is working, and stops it with a reason", async () => {
    const calls = fakeServer(watched({ "POST /api/org/agents/a-parts/stop": () => json(null, 204) }), CONTROL);
    renderApp("/agents/a-parts");
    expect(await screen.findByText("Working.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Stop…" }));
    await userEvent.type(screen.getByLabelText("Why"), "sending duplicate reminders");
    await userEvent.click(screen.getByRole("button", { name: "Stop the agent" }));
    await waitFor(() => expect(sent(calls, "POST")).toHaveLength(1));
    expect(sent(calls, "POST")[0]).toMatchObject({ path: "/api/org/agents/a-parts/stop",
      body: { reason: "sending duplicate reminders" } });
  });

  it("shows who stopped it and why, and resumes it", async () => {
    const calls = fakeServer(watched({ "GET /api/org/agents/a-parts": STOPPED,
      "POST /api/org/agents/a-parts/resume": () => json(null, 204) }), CONTROL);
    const { container } = renderApp("/agents/a-parts");
    expect(await screen.findByText(/Stopped by nimal@garage.example .*: sending duplicate reminders\./)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Stop…" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Resume" }));
    await waitFor(() => expect(sent(calls, "POST").map((c) => c.path)).toEqual(["/api/org/agents/a-parts/resume"]));
    expect(await axe(container)).toHaveNoViolations();
  });

  it("leaves a whole company's stop to its administrator", async () => {
    fakeServer(watched({ "GET /api/org/agents/a-parts": { ...STOPPED,
      stop: { scope: "tenant", reason: "learner away", by: "ceo@garage.example", at: "2026-10-18T05:00:00Z" } } }), CONTROL);
    renderApp("/agents/a-parts");
    expect(await screen.findByText(/Every agent in the company was stopped by ceo@garage.example/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Resume" })).not.toBeInTheDocument();
  });

  it("shows the week a line a day and its latest runs, and no cap choice for a manager", async () => {
    const { container } = (fakeServer(watched(), CONTROL), renderApp("/agents/a-parts"));
    const section = await screen.findByRole("region", { name: "Activity" });
    expect(await within(section).findByText(/43 runs/)).toBeInTheDocument();
    expect(within(section).getByText(/3 events · 40 rechecks/)).toBeInTheDocument();
    expect(within(section).getByText(/1 failed/)).toBeInTheDocument();
    expect(within(section).getByText("10,000 tokens")).toBeInTheDocument();
    expect(await within(section).findByText(/refused/)).toBeInTheDocument();
    expect(within(section).queryByLabelText("When it reaches its model-use cap")).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("lets the administrator choose what happens at the model-use cap", async () => {
    const calls = fakeServer(watched({ "PUT /api/org/agents/a-parts/compute-at-cap": {} }),
      [...CONTROL, "org_agent:set_compute_policy"]);
    renderApp("/agents/a-parts");
    const choice = await screen.findByLabelText("When it reaches its model-use cap");
    expect(screen.getByText("Now it keeps counting.")).toBeInTheDocument();
    await userEvent.selectOptions(choice, "stop");
    await waitFor(() => expect(sent(calls, "PUT")).toHaveLength(1));
    expect(sent(calls, "PUT")[0].body).toEqual({ at_cap: "stop" });
  });

  it("hides the activity without the capabilities", async () => {
    fakeServer(routes(), MANAGER);
    renderApp("/agents/a-parts");
    expect(await screen.findByRole("region", { name: /Its job/ })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Activity" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Stop…" })).not.toBeInTheDocument();
  });

  it("marks a stopped agent in the list and on the chart", async () => {
    const chart: Position[] = [...CHART, { id: "a-parts", title: "Parts — Colombo", description: null, template_ref: null,
      reports_to: "seat-1", retired_at: null, seat_type: "agent", layer: "business", holders: [], vacant: false, items_go_to: null, system_administrator: false }];
    fakeServer(routes({ "GET /api/org/agents": [{ ...SEAT, stopped: true }], "GET /api/org/chart": chart }), MANAGER);
    const list = renderApp("/agents");
    expect(await screen.findByText("Stopped")).toBeInTheDocument();
    list.unmount();
    renderApp("/org/chart");
    await userEvent.click(await screen.findByRole("tab", { name: "List" }));
    expect(await screen.findByText(/agent \(business\), stopped/)).toBeInTheDocument();
  });
});

describe("rules, corrections and lessons (Decision 102)", () => {
  const RULE = { when: "facts.days_overdue > 14 && facts.reminders_in_last_7_days == 0",
    description: "The invoice is more than 14 days overdue and no reminder went in the last 7 days.",
    set_by: "ceo@nissan.example" };
  const RULED: AgentSeatDetail = { ...DETAIL,
    delegated: ["purchase_order:draft", "stock:reserve", "invoice:send_reminder", "customer:send_statement", "purchase_order:send", "payable:pay"],
    preauthorized: { "invoice:send_reminder": RULE },
    asking: { ...DETAIL.asking, "invoice:send_reminder": { risk_class: "external", preauthorizable: true },
      "customer:send_statement": { risk_class: "external", preauthorizable: true },
      "purchase_order:send": { risk_class: "external", preauthorizable: false },
      "payable:pay": { risk_class: "irreversible", preauthorizable: false } } };
  const CORRECTION: AgentCorrection = { id: "c1", item_id: "i1", fill_id: null, form_id: null,
    capability: "purchase_order:draft", case_ref: "job:j1", untaught: [],
    before: { body: "Your car is redy." }, after: { body: "Your car is ready." }, changed: ["body"], note: null,
    corrected_by: "dilani@nissan.example", created_at: "2026-10-19T04:00:00Z", teach: true,
    taught_at: "2026-10-19T04:00:05Z", withdrawn_at: null };

  it("shows what it does without asking under a rule, to a manager who cannot change it", async () => {
    fakeServer(routes({ "GET /api/org/agents/a-parts": RULED }), MANAGER);
    renderApp("/agents/a-parts");
    expect(await screen.findByText("Without asking, under a rule, set by ceo@nissan.example:")).toBeInTheDocument();
    expect(screen.getByText(RULE.description)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change rule" })).not.toBeInTheDocument();
  });

  it("says how each action asks", async () => {
    fakeServer(routes({ "GET /api/org/agents/a-parts": RULED }), MANAGER);
    renderApp("/agents/a-parts");
    expect(await screen.findByText("Goes ahead on its own, within its limit.")).toBeInTheDocument();
    expect(screen.getByText("Goes ahead on its own.")).toBeInTheDocument();
    expect(screen.getByText("Asks a person first.")).toBeInTheDocument();
    expect(screen.getByText("Always asks a person: Garage Desk's rule.")).toBeInTheDocument();
    expect(screen.getByText("Always asks a person: it can't be undone.")).toBeInTheDocument();
  });

  it("lets the administrator set a rule only where one can go, and ask again", async () => {
    const calls = fakeServer(routes({ "GET /api/org/agents/a-parts": RULED,
      "PUT /api/org/agents/a-parts/delegations/customer:send_statement/preauthorized": () => json(null, 204),
      "PUT /api/org/agents/a-parts/delegations/invoice:send_reminder/preauthorized": () => json(null, 204) }),
    [...MANAGER, "org_agent:preauthorize"]);
    const { container } = renderApp("/agents/a-parts");
    await screen.findByText(RULE.description);
    expect(screen.getAllByRole("button", { name: "Set a rule…" })).toHaveLength(1);  // the statement only
    expect(screen.getAllByRole("button", { name: "Change rule" })).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Set a rule…" }));
    await userEvent.type(screen.getByLabelText("In words"), "Statements go without asking.");
    await userEvent.type(screen.getByLabelText("The rule that runs"), "true");
    await userEvent.click(screen.getByRole("button", { name: "Save the rule" }));
    await userEvent.click(await screen.findByRole("button", { name: "Always ask" }));
    await waitFor(() => expect(sent(calls, "PUT")).toHaveLength(2));
    expect(sent(calls, "PUT").map((c) => [c.path, c.body])).toEqual([
      ["/api/org/agents/a-parts/delegations/customer%3Asend_statement/preauthorized",
        { preauthorized: true, when: "true", when_description: "Statements go without asking." }],
      ["/api/org/agents/a-parts/delegations/invoice%3Asend_reminder/preauthorized", { preauthorized: false }]]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("lists what people corrected, before and after, and withdraws a lesson", async () => {
    const calls = fakeServer(routes({ "GET /api/org/agents/a-parts/corrections": page([CORRECTION]),
      "POST /api/org/agents/a-parts/corrections/c1/withdraw": () => json(null, 204) }),
    [...MANAGER, "org_agent:list_corrections", "org_agent:withdraw_correction"]);
    const { container } = renderApp("/agents/a-parts");
    const section = (await screen.findByRole("heading", { name: "What people corrected" })).closest("section") as HTMLElement;
    expect(await within(section).findByText("Your car is redy.")).toBeInTheDocument();
    expect(within(section).getByText("Your car is ready.")).toBeInTheDocument();
    expect(within(section).getByText(/by dilani@nissan.example/)).toBeInTheDocument();
    expect(within(section).getByText("Taught")).toBeInTheDocument();
    await userEvent.click(within(section).getByRole("button", { name: /Withdraw the lesson/ }));
    await waitFor(() => expect(sent(calls, "POST").map((c) => c.path)).toEqual(["/api/org/agents/a-parts/corrections/c1/withdraw"]));
    expect(await axe(container)).toHaveNoViolations();
  });

  it("offers no withdrawal of a lesson already withdrawn or never taught, nor without the capability", async () => {
    fakeServer(routes({ "GET /api/org/agents/a-parts/corrections": page([
      { ...CORRECTION, id: "c2", withdrawn_at: "2026-10-19T05:00:00Z" }, { ...CORRECTION, id: "c3", teach: false }]) }),
    [...MANAGER, "org_agent:list_corrections", "org_agent:withdraw_correction"]);
    renderApp("/agents/a-parts");
    expect(await screen.findByText("Kept, not taught")).toBeInTheDocument();
    expect(screen.getByText(/^Withdrawn /)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Withdraw the lesson/ })).not.toBeInTheDocument();
  });

  it("shows a correction to a form the Screen Assistant filled, the amount kept but not taught (Decision 107)", async () => {
    const fill: AgentCorrection = { ...CORRECTION, id: "c4", item_id: null, capability: null, case_ref: null,
      fill_id: "f1", form_id: "estimate_price", changed: ["labour", "other"], untaught: ["other"],
      before: { labour: "BRK-01", other: 8000 }, after: { labour: "BRK-01, SCN-01", other: "9500" } };
    fakeServer(routes({ "GET /api/org/agents/a-parts/corrections": page([fill]) }),
      [...MANAGER, "org_agent:list_corrections", "org_agent:withdraw_correction"]);
    const { container } = renderApp("/agents/a-parts");
    const section = (await screen.findByRole("heading", { name: "What people corrected" })).closest("section") as HTMLElement;
    expect(await within(section).findByText(/Price an estimate, filled in the Assistant panel/)).toBeInTheDocument();
    expect(within(section).getByText("BRK-01, SCN-01")).toBeInTheDocument();
    const amount = within(section).getByText("Parts and other").closest("dt") as HTMLElement;
    expect(within(amount).getByText("kept, not taught")).toBeInTheDocument();
    const labour = within(section).getByText("Labour").closest("dt") as HTMLElement;
    expect(within(labour).queryByText("kept, not taught")).not.toBeInTheDocument();
    expect(within(section).getByRole("button", { name: /Withdraw the lesson/ })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("hides corrections from someone who may not list them", async () => {
    fakeServer(routes(), MANAGER);
    renderApp("/agents/a-parts");
    await screen.findByText("What it may do");
    expect(screen.queryByRole("heading", { name: "What people corrected" })).not.toBeInTheDocument();
  });

  it("shows the lessons it is told in its briefing", async () => {
    fakeServer(routes({ "GET /api/org/agents/a-parts/briefing": { authority: "-", open_loops: "-",
      lessons: "- On estimate emails, say \"ready\", not \"redy\"." } }), [...MANAGER, "org_agent:read_briefing"]);
    renderApp("/agents/a-parts");
    expect(await screen.findByText("Lessons it has learned")).toBeInTheDocument();
    expect(screen.getByText(/say "ready", not "redy"/)).toBeInTheDocument();
  });
});
