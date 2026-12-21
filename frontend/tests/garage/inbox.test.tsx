import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { fakeServer, json, renderApp, signIn, type Call } from "./server";
import type { Item, ItemSummary, Proposal } from "../../src/types/inbox";

vi.mock("../../src/lib/sse", () => ({ streamChat: () => ({ cancel: vi.fn() }) }));

const CAPS = ["inbox:list", "inbox:read", "inbox:decide", "inbox:message"];
const SOON = new Date(Date.now() + 22 * 3600_000 + 60_000).toISOString();
const PAST = new Date(Date.now() - 3600_000).toISOString();

function summary(id: string, extra: Partial<ItemSummary> = {}): ItemSummary {
  return {
    id, kind: "confirmation", title: `Send purchase order ${id}`, case_ref: `purchase_order:${id}`, state: "open",
    deadline: SOON, created_at: "2026-10-11T17:00:00Z", raised_by_seat: "Parts — Colombo",
    raised_by_seat_id: "a-parts", addressed_to: "Storekeeper — Colombo", addressed_to_id: "seat-1", version: 1, times_raised: 1, topic: null, ...extra,
  };
}

function proposal(version: number, quantity: number): Proposal {
  return { version, capability: "purchase_order:send", arguments: { purchase_order_id: "po-1", quantity },
    executable: true, reasons: "0 on hand, reorder level 4.", proposed_by: "a-parts", created_at: "2026-10-11T17:00:10Z" };
}

function item(id: string, proposals: Proposal[], extra: Partial<Item> = {}): Item {
  return { ...summary(id, { version: proposals.at(-1)?.version ?? null }), proposals, messages: [], executions: [],
    what_the_agent_did: [{ occurred_at: "2026-10-11T17:00:09Z", capability: "purchase_order:draft", outcome: "succeeded",
      actor_id: "a-parts", actor_kind: "agent", failure: null }], ...extra };
}

const decisions = (calls: Call[]) => calls.filter((c) => c.path.endsWith("/decision"));

beforeEach(signIn);
afterEach(() => vi.restoreAllMocks());

describe("the inbox", () => {
  it("lists requests with who raised them, how long is left, and a vacancy covered", async () => {
    fakeServer({ "GET /api/inbox?state=open": [
      summary("po1"),
      summary("stuck1", { kind: "stuck", title: "A part request has waited over 4 hours", deadline: PAST, version: null,
        addressed_to: "Storekeeper — Jaffna", addressed_to_id: "seat-jaffna" })],
      "GET /api/inbox?state=all": [] }, CAPS);
    const { container } = renderApp("/inbox");
    const list = await screen.findByRole("list", { name: "Requests" });
    expect(within(list).getByText("Send purchase order po1")).toBeInTheDocument();
    expect(within(list).getByText("22 h left")).toBeInTheDocument();
    expect(within(list).getByText("overdue")).toBeInTheDocument();
    expect(within(list).getByText(/for Storekeeper — Jaffna \(vacant\)/)).toBeInTheDocument();
    expect(within(list).getAllByText(/Parts — Colombo · AI/)).toHaveLength(2);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("shows an agent's gap report as something missing, with how often it was reported", async () => {
    fakeServer({ "GET /api/inbox?state=open": [
      summary("g1", { kind: "gap", title: "Wheel alignment is not on the labour list", case_ref: "job:j1",
        version: null, raised_by_seat: "Intake", times_raised: 3, topic: "labour_list" }),
      summary("q1", { kind: "question", title: "Which supplier?", version: null })],
      "GET /api/inbox?state=all": [] }, CAPS);
    const { container } = renderApp("/inbox");
    const list = await screen.findByRole("list", { name: "Requests" });
    expect(within(list).getByText("Something is missing · reported 3 times")).toBeInTheDocument();
    expect(within(list).getByText("Question")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("approves the version on screen", async () => {
    const calls = fakeServer({
      "GET /api/inbox?state=open": [summary("po1")], "GET /api/inbox?state=all": [],
      "GET /api/inbox/po1": item("po1", [proposal(1, 4)]),
      "POST /api/inbox/po1/decision": { id: "po1", state: "approved", version: 1 },
    }, CAPS);
    const { container } = renderApp("/inbox/po1");
    expect(await screen.findByText("0 on hand, reorder level 4.")).toBeInTheDocument();
    expect(screen.getByText("purchase_order:draft")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(screen.getByRole("button", { name: "Approve version 1" }));
    await waitFor(() => expect(decisions(calls)).toHaveLength(1));
    expect(decisions(calls)[0].body).toEqual({ decision: "approve", version: 1 });
  });

  it("announces a revision and shows the 409 when the old version is approved", async () => {
    let revised = false;
    fakeServer({
      "GET /api/inbox?state=open": [summary("po1")], "GET /api/inbox?state=all": [],
      "GET /api/inbox/po1": () => item("po1", revised ? [proposal(1, 4), proposal(2, 6)] : [proposal(1, 4)]),
      "POST /api/inbox/po1/decision": () => {
        revised = true;
        return json({ detail: "the proposal is at version 2 — you approved version 1; nothing ran" }, 409);
      },
    }, CAPS);
    renderApp("/inbox/po1");
    await userEvent.click(await screen.findByRole("button", { name: "Approve version 1" }));
    expect(await screen.findByText("the proposal is at version 2 — you approved version 1; nothing ran")).toBeInTheDocument();
    expect(await screen.findByText(/revised this to version 2 since you opened it/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show version 2" }));
    expect(await screen.findByRole("button", { name: "Approve version 2" })).toBeInTheDocument();
  });

  it("corrects into a new version, keeping a number a number", async () => {
    const calls = fakeServer({
      "GET /api/inbox?state=open": [summary("po1")], "GET /api/inbox?state=all": [],
      "GET /api/inbox/po1": item("po1", [proposal(1, 8)]),
      "POST /api/inbox/po1/decision": { id: "po1", state: "approved", version: 2 },
    }, CAPS);
    renderApp("/inbox/po1");
    await userEvent.click(await screen.findByRole("button", { name: "Correct…" }));
    const qty = screen.getByLabelText("Quantity");
    await userEvent.clear(qty);
    await userEvent.type(qty, "4");
    await userEvent.click(screen.getByRole("button", { name: "Save as a new version and run it" }));
    await waitFor(() => expect(decisions(calls)).toHaveLength(1));
    expect(decisions(calls)[0].body).toEqual({ decision: "correct", version: 1,
      arguments: { purchase_order_id: "po-1", quantity: 4 }, teach: true });
  });

  it("keeps the reject dialog open with the refusal", async () => {
    fakeServer({
      "GET /api/inbox?state=open": [summary("po1")], "GET /api/inbox?state=all": [],
      "GET /api/inbox/po1": item("po1", [proposal(1, 4)]),
      "POST /api/inbox/po1/decision": () => json({ detail: "not permitted", capability: "inbox:decide" }, 403),
    }, CAPS);
    renderApp("/inbox/po1");
    await userEvent.click(await screen.findByRole("button", { name: "Reject…" }));
    await userEvent.type(screen.getByLabelText("Why (optional)"), "wrong supplier");
    await userEvent.click(screen.getByRole("button", { name: "Reject" }));
    expect(await screen.findByText("Not permitted: this needs inbox:decide.")).toBeInTheDocument();
    expect(screen.getByLabelText("Why (optional)")).toHaveValue("wrong supplier");
  });

  it("offers a question only reply, take over and reject", async () => {
    const calls = fakeServer({
      "GET /api/inbox?state=open": [], "GET /api/inbox?state=all": [],
      "GET /api/inbox/q1": item("q1", [], { kind: "question", title: "Bill CAP-24151 is 3% above its order",
        case_ref: "supplier_bill:(not visible to you)" }),
      "POST /api/inbox/q1/messages": { seq: 1, verdict: null, state: "open" },
    }, CAPS);
    renderApp("/inbox/q1");
    expect(await screen.findByRole("button", { name: "I'll handle it" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "No — reject…" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Approve/ })).not.toBeInTheDocument();
    expect(screen.getByText("supplier_bill:(not visible to you)").closest("a")).toBeNull();
    const box = screen.getByLabelText(/Your reply/);
    expect(box).toHaveValue("");
    await userEvent.type(box, "Pay the order price, not the bill's.");
    await userEvent.click(screen.getByRole("button", { name: "Send reply" }));
    await waitFor(() => expect(calls.some((c) => c.path === "/api/inbox/q1/messages")).toBe(true));
    expect(calls.find((c) => c.path === "/api/inbox/q1/messages")?.body)
      .toEqual({ body: "Pay the order price, not the bill's.", version_seen: null });
  });

  it("approves several ticked requests, each at its own version, and lists the ones refused", async () => {
    const calls = fakeServer({
      "GET /api/inbox?state=open": [summary("po1"), summary("po2", { version: 3 }), summary("q1", { kind: "question", version: null })],
      "GET /api/inbox?state=all": [],
      "POST /api/inbox/po1/decision": { id: "po1", state: "approved", version: 1 },
      "POST /api/inbox/po2/decision": () => json({ detail: "the proposal is at version 4 — you approved version 3; nothing ran" }, 409),
    }, CAPS);
    renderApp("/inbox");
    await userEvent.click(await screen.findByLabelText("Select Send purchase order po1, version 1"));
    await userEvent.click(screen.getByLabelText("Select Send purchase order po2, version 3"));
    expect(screen.queryByLabelText(/Select Send purchase order q1/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Approve 2 requests" }));
    expect(await screen.findByText(/Approved 1\. 1 not approved:/)).toBeInTheDocument();
    expect(screen.getByText("the proposal is at version 4 — you approved version 3; nothing ran")).toBeInTheDocument();
    expect(decisions(calls).map((c) => [c.path, c.body])).toEqual([
      ["/api/inbox/po1/decision", { decision: "approve", version: 1 }],
      ["/api/inbox/po2/decision", { decision: "approve", version: 3 }],
    ]);
  });

  it("offers no ticking or deciding without inbox:decide", async () => {
    fakeServer({ "GET /api/inbox?state=open": [summary("po1")], "GET /api/inbox?state=all": [],
      "GET /api/inbox/po1": item("po1", [proposal(1, 4)]) }, ["inbox:list", "inbox:read"]);
    renderApp("/inbox/po1");
    await screen.findByText("0 on hand, reorder level 4.");
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve version 1" })).not.toBeInTheDocument();
  });

  it("redirects someone without inbox:list", async () => {
    fakeServer({}, []);
    renderApp("/inbox");
    expect(await screen.findByRole("heading", { name: /Good (morning|afternoon|evening)/ })).toBeInTheDocument();
  });
});

describe("why it asks, and teaching by correcting (Decision 102)", () => {
  const ASKS = { verdict: "needs_approval", reason: { kind: "risk", detail: "external", risk: "external and not pre-authorized" },
    approver: { seat_id: "seat-1", title: "Storekeeper — Colombo", holder: "sunil@nissan.example" } };
  const routesFor = (it: Item, extra: Record<string, unknown> = {}) => ({
    "GET /api/inbox?state=open": [summary(it.id)], "GET /api/inbox?state=all": [], [`GET /api/inbox/${it.id}`]: it,
    [`POST /api/inbox/${it.id}/decision`]: { id: it.id, state: "approved", version: 2 }, ...extra });

  it("says why the request is asking, from the agent's dry run", async () => {
    const calls = fakeServer(routesFor(item("po1", [proposal(1, 8)]),
      { "POST /api/org/agents/a-parts/dry-run": ASKS }), [...CAPS, "org_agent:dry_run"]);
    const { container } = renderApp("/inbox/po1");
    expect(await screen.findByText(/A person decides\. It reaches outside Garage Desk.*It would ask Storekeeper — Colombo \(sunil@nissan.example\)\./))
      .toBeInTheDocument();
    expect(calls.find((c) => c.path.endsWith("/dry-run"))?.body).toEqual(
      { capability: "purchase_order:send", arguments: { purchase_order_id: "po-1", quantity: 8 } });
    expect(await axe(container)).toHaveNoViolations();
  });

  it("asks nothing of the dry run without org_agent:dry_run", async () => {
    const calls = fakeServer(routesFor(item("po1", [proposal(1, 8)])), CAPS);
    renderApp("/inbox/po1");
    await screen.findByRole("button", { name: "Correct…" });
    expect(screen.queryByText("Why this is asking you")).not.toBeInTheDocument();
    expect(calls.some((c) => c.path.endsWith("/dry-run"))).toBe(false);
  });

  it("checks the edited version, and corrects without teaching when unticked", async () => {
    const calls = fakeServer(routesFor(item("po1", [proposal(1, 8)]), {
      "POST /api/org/agents/a-parts/dry-run": (body: { arguments: { quantity: number } }) =>
        body.arguments.quantity === 4
          ? { verdict: "allowed", reason: { kind: "rule", detail: "rule", rule: { description: "Small orders go without asking.", expression: "x" } }, approver: null }
          : ASKS }), [...CAPS, "org_agent:dry_run"]);
    renderApp("/inbox/po1");
    await userEvent.click(await screen.findByRole("button", { name: "Correct…" }));
    const qty = screen.getByLabelText("Quantity");
    await userEvent.clear(qty);
    await userEvent.type(qty, "4");
    await userEvent.click(screen.getByRole("button", { name: "Would the agent be allowed this?" }));
    expect(await screen.findByText("It would go ahead without asking, under the rule: Small orders go without asking."))
      .toBeInTheDocument();
    await userEvent.click(screen.getByLabelText("Teach the agent this"));
    await userEvent.click(screen.getByRole("button", { name: "Save as a new version and run it" }));
    await waitFor(() => expect(decisions(calls)).toHaveLength(1));
    expect(decisions(calls)[0].body).toEqual({ decision: "correct", version: 1,
      arguments: { purchase_order_id: "po-1", quantity: 4 }, teach: false });
  });

  it("offers no teaching for a one-off kind, or for a request no agent raised", async () => {
    const oneOff: Proposal = { ...proposal(1, 8), learns: false };
    const calls = fakeServer(routesFor(item("po1", [oneOff])), CAPS);
    renderApp("/inbox/po1");
    await userEvent.click(await screen.findByRole("button", { name: "Correct…" }));
    expect(screen.queryByLabelText("Teach the agent this")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save as a new version and run it" }));
    await waitFor(() => expect(decisions(calls)).toHaveLength(1));
    expect(decisions(calls)[0].body).not.toHaveProperty("teach");
  });

  it("teaches what the agent revised when its later version is approved", async () => {
    const calls = fakeServer(routesFor(item("po1", [proposal(1, 8), proposal(2, 6)])), CAPS);
    renderApp("/inbox/po1");
    await userEvent.click(await screen.findByLabelText("Teach the agent what changed since its first version"));
    await userEvent.click(screen.getByRole("button", { name: "Approve version 2" }));
    await waitFor(() => expect(decisions(calls)).toHaveLength(1));
    expect(decisions(calls)[0].body).toEqual({ decision: "approve", version: 2, teach: false });
  });

  it("says whether the agent learned from the edit", async () => {
    const done = item("po1", [proposal(1, 8), proposal(2, 4)], { state: "approved",
      correction: { id: "c1", changed: ["quantity"], teach: true, taught_at: null, withdrawn_at: null } });
    fakeServer(routesFor(done), CAPS);
    renderApp("/inbox/po1");
    expect(await screen.findByText("Learned from your edit.")).toBeInTheDocument();
  });
});
