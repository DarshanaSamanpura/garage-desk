import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { fakeServer, json, page, renderApp, signIn, type Call } from "./server";
import type { GroupDetail } from "../../src/types/authz";

vi.mock("../../src/lib/sse", () => ({ streamChat: () => ({ cancel: vi.fn() }) }));

const ADMIN = ["authz_group:list", "authz_group:read", "authz_group:create", "authz_group:update",
  "authz_group:delete", "authz_grant:add", "authz_grant:remove", "authz_member:add", "authz_member:remove",
  "authz_restriction:create", "authz_restriction:delete", "authz_capability:list", "authz_principal:list"];

const MECHANICS: GroupDetail = {
  id: "g-mech", name: "Mechanics", description: "Works the job card.", patterns: [],
  capabilities: [{ key: "job:read", retired: false, pattern: null },
    { key: "job:old_thing", retired: true, pattern: null }],
  members: [{ id: "pos-1", kind: "position", email: null, title: "Mechanic — Colombo 1", owner_id: null }],
  restrictions: [{ id: "r1", resource: "estimate", denied_columns: ["amount", "discount_pct"], row_predicate: null }],
};

const CATALOG = [
  { key: "job:read", kind: "service", source: "x", risk_class: "read", description: "See a job card", retired: false },
  { key: "invoice:refund", kind: "service", source: "x", risk_class: "irreversible", description: "Refund a payment", retired: false },
  { key: "job:record_work", kind: "service", source: "x", risk_class: "write", description: "Record work done", retired: false },
];

function groupRoutes(extra: Record<string, unknown> = {}) {
  return {
    "GET /api/admin/groups": [{ id: "g-mech", name: "Mechanics", description: "Works the job card.",
      members: 4, capabilities: ["job:read"], patterns: [] },
      { id: "g-admin", name: "Company administrators", description: null, members: 3, capabilities: [], patterns: ["*"] }],
    "GET /api/admin/groups/g-mech": MECHANICS,
    "GET /api/admin/capabilities": CATALOG,
    ...extra,
  };
}

const entitlementFetches = (calls: Call[]) => calls.filter((c) => c.path === "/api/me/entitlements").length;

beforeEach(signIn);
afterEach(() => vi.restoreAllMocks());

describe("groups", () => {
  it("shows 50 groups, then 100, then all 120 with Load more, a page at a time (F12)", async () => {
    const all = Array.from({ length: 120 }, (_, n) => ({ id: `g${n}`, name: `Group ${String(n).padStart(3, "0")}`,
      description: null, members: 0, capabilities: [], patterns: [] }));
    const calls = fakeServer({
      "GET /api/admin/groups": (_: unknown, url: string) => {
        const from = Number(new URL(url, "http://x").searchParams.get("cursor") ?? 0);
        const next = from + 50 < all.length ? String(from + 50) : null;
        return page(all.slice(from, from + 50), next);
      },
    }, ADMIN);
    renderApp("/admin/groups");
    expect(await screen.findByText("Group 049")).toBeInTheDocument();
    expect(screen.queryByText("Group 050")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByText("Group 099")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByText("Group 119")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(121);
    expect(calls.filter((c) => c.path === "/api/admin/groups")).toHaveLength(3);
  });

  it("lists groups, a live '*' as everything, and hides New group without authz_group:create", async () => {
    fakeServer(groupRoutes(), ["authz_group:list"]);
    renderApp("/admin/groups");
    expect(await screen.findByRole("link", { name: "Mechanics" })).toHaveAttribute("href", "/admin/groups/g-mech");
    expect(screen.getByText("everything")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New group" })).not.toBeInTheDocument();
  });

  it("shows a duplicate name's 409 verbatim and keeps the dialog and its input", async () => {
    fakeServer(groupRoutes({ "POST /api/admin/groups": () => json({ detail: "a group named Mechanics already exists" }, 409) }), ADMIN);
    renderApp("/admin/groups");
    await userEvent.click(await screen.findByRole("button", { name: "New group" }));
    await userEvent.type(screen.getByLabelText("Name"), "Mechanics");
    await userEvent.click(screen.getByRole("button", { name: "Create group" }));
    expect(await screen.findByText("a group named Mechanics already exists")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Mechanics");
  });

  it("redirects a person without authz_group:list away from the page", async () => {
    fakeServer(groupRoutes(), []);
    renderApp("/admin/groups");
    expect(await screen.findByRole("heading", { name: /Good (morning|afternoon|evening)/ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Groups" })).not.toBeInTheDocument();
  });

  it("says only 'Not found.' for a group outside reach", async () => {
    fakeServer(groupRoutes({ "GET /api/admin/groups/g-other": () => json({ detail: "group g-other not found in tenant" }, 404) }), ADMIN);
    renderApp("/admin/groups/g-other");
    expect(await screen.findByText("Not found.")).toBeInTheDocument();
    expect(screen.queryByText(/tenant/)).not.toBeInTheDocument();
  });

  it("shows a group's capabilities, retired ones flagged, its restrictions and its positions", async () => {
    fakeServer(groupRoutes(), ADMIN);
    const { container } = renderApp("/admin/groups/g-mech");
    expect(await screen.findByText("See a job card")).toBeInTheDocument();
    expect(screen.getByText(/retired — revoke it/)).toBeInTheDocument();
    expect(screen.getByText("amount, discount_pct")).toBeInTheDocument();
    expect(screen.getByText("Mechanic — Colombo 1")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("makes granting an irreversible capability a deliberate choice, then refreshes entitlements", async () => {
    const calls = fakeServer(groupRoutes({
      "PUT /api/admin/groups/g-mech/capabilities/invoice%3Arefund": () => json(null, 204) }), ADMIN);
    renderApp("/admin/groups/g-mech");
    await userEvent.click(await screen.findByRole("button", { name: "Grant…" }));
    const list = screen.getByRole("list", { name: "Capabilities to grant" });
    expect(within(list).queryByText("See a job card")).not.toBeInTheDocument();  // already granted
    await userEvent.click(within(list).getByText("Refund a payment"));
    const before = entitlementFetches(calls);
    await userEvent.click(screen.getByRole("button", { name: "Grant — it cannot be undone" }));
    await waitFor(() => expect(entitlementFetches(calls)).toBeGreaterThan(before));
    expect(calls.some((c) => c.method === "PUT" && c.url.endsWith("invoice%3Arefund"))).toBe(true);
  });

  it("names the missing capability on a plain 'not permitted' and keeps the grant dialog open", async () => {
    fakeServer(groupRoutes({ "PUT /api/admin/groups/g-mech/capabilities/job%3Arecord_work":
      () => json({ detail: "not permitted", capability: "authz_grant:add" }, 403) }), ADMIN);
    renderApp("/admin/groups/g-mech");
    await userEvent.click(await screen.findByRole("button", { name: "Grant…" }));
    await userEvent.click(screen.getByText("Record work done"));
    await userEvent.click(screen.getByRole("button", { name: "Grant" }));
    expect(await screen.findByText("Not permitted: this needs authz_grant:add.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Grant a capability" })).toBeInTheDocument();
  });

  it("shows a reach refusal verbatim", async () => {
    const reason = "cannot grant invoice:refund: the group would be beyond your reach — it grants capabilities you do not hold: invoice:refund";
    fakeServer(groupRoutes({ "PUT /api/admin/groups/g-mech/capabilities/invoice%3Arefund": () => json({ detail: reason }, 403) }), ADMIN);
    renderApp("/admin/groups/g-mech");
    await userEvent.click(await screen.findByRole("button", { name: "Grant…" }));
    await userEvent.click(screen.getByText("Refund a payment"));
    await userEvent.click(screen.getByRole("button", { name: "Grant — it cannot be undone" }));
    expect(await screen.findByText(reason)).toBeInTheDocument();
  });

  it("sends one row condition — 'is one of' as a list — on a chosen resource", async () => {
    const calls = fakeServer(groupRoutes({ "POST /api/admin/restrictions": { id: "r2" } }), ADMIN);
    renderApp("/admin/groups/g-mech");
    await userEvent.click(await screen.findByRole("button", { name: "Add a restriction…" }));
    await userEvent.selectOptions(screen.getByLabelText("On"), "job");
    await userEvent.type(screen.getByLabelText("Field"), "garage");
    await userEvent.selectOptions(screen.getByLabelText("Condition"), "in");
    await userEvent.type(screen.getByLabelText("Value"), "colombo, jaffna");
    expect(screen.getByText("Job: only where garage is one of colombo, jaffna.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add restriction" }));
    await waitFor(() => expect(calls.some((c) => c.path === "/api/admin/restrictions")).toBe(true));
    expect(calls.find((c) => c.path === "/api/admin/restrictions")?.body).toEqual({
      scope: "group", target_id: "g-mech", resource: "job", denied_columns: [],
      row_predicate: { field: "garage", op: "in", value: ["colombo", "jaffna"] },
    });
  });

  it("sends value null for 'is empty' and the hidden columns", async () => {
    const calls = fakeServer(groupRoutes({ "POST /api/admin/restrictions": { id: "r3" } }), ADMIN);
    renderApp("/admin/groups/g-mech");
    await userEvent.click(await screen.findByRole("button", { name: "Add a restriction…" }));
    await userEvent.selectOptions(screen.getByLabelText("On"), "invoice");
    await userEvent.type(screen.getByLabelText("Column to hide"), "total");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    await userEvent.type(screen.getByLabelText("Field"), "due_on");
    await userEvent.selectOptions(screen.getByLabelText("Condition"), "is_null");
    expect(screen.getByLabelText("Value")).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Add restriction" }));
    await waitFor(() => expect(calls.some((c) => c.path === "/api/admin/restrictions")).toBe(true));
    expect(calls.find((c) => c.path === "/api/admin/restrictions")?.body).toMatchObject({
      resource: "invoice", denied_columns: ["total"], row_predicate: { field: "due_on", op: "is_null", value: null },
    });
  });

  it("adds a position by searching its title, never by id", async () => {
    const calls = fakeServer(groupRoutes({
      "GET /api/admin/principals?q=Mechanic": [
        { id: "pos-1", kind: "position", email: null, title: "Mechanic — Colombo 1", owner_id: null, groups: ["Mechanics"] },
        { id: "pos-2", kind: "position", email: null, title: "Mechanic — Jaffna 1", owner_id: null, groups: [] }],
      "PUT /api/admin/groups/g-mech/members/pos-2": () => json(null, 204),
    }), ADMIN);
    renderApp("/admin/groups/g-mech");
    await userEvent.click(await screen.findByRole("button", { name: "Add a member…" }));
    await userEvent.type(screen.getByLabelText("Search positions and people"), "Mechanic");
    const matches = await screen.findByRole("list", { name: "Matches" });
    expect(within(matches).queryByText("Mechanic — Colombo 1")).not.toBeInTheDocument(); // already a member
    await userEvent.click(within(matches).getByText("Mechanic — Jaffna 1"));
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PUT" && c.path.endsWith("/members/pos-2"))).toBe(true));
  });

  it("deletes a group after saying what goes with it", async () => {
    const calls = fakeServer(groupRoutes({ "DELETE /api/admin/groups/g-mech": () => json(null, 204) }), ADMIN);
    renderApp("/admin/groups/g-mech");
    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
    expect(screen.getByText(/grants, memberships and restrictions go with it/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Delete the group" }));
    expect(await screen.findByRole("heading", { name: "Groups" })).toBeInTheDocument();
    expect(calls.some((c) => c.method === "DELETE" && c.path === "/api/admin/groups/g-mech")).toBe(true);
  });
});
