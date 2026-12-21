import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { fakeServer, json, renderApp, signIn, type Call } from "./server";
import type { Position } from "../../src/types/org";

vi.mock("../../src/lib/sse", () => ({ streamChat: () => ({ cancel: vi.fn() }) }));

function pos(id: string, title: string, reportsTo: string | null, extra: Partial<Position> = {}): Position {
  return { id, title, description: null, template_ref: null, reports_to: reportsTo, retired_at: null,
    seat_type: "human", layer: "business", vacant: false, items_go_to: null, system_administrator: false,
    holders: [{ id: `u-${id}`, kind: "human", email: `${id}@nissan.example`, since: "2026-10-01T00:00:00Z" }], ...extra };
}

const CHART: Position[] = [
  pos("ceo", "CEO", null),
  pos("gm-col", "Garage Manager — Colombo", "ceo"),
  pos("gm-jaf", "Garage Manager — Jaffna", "ceo"),
  pos("store-col", "Storekeeper — Colombo", "gm-col"),
  pos("store-jaf", "Storekeeper — Jaffna", "gm-jaf", { holders: [], vacant: true,
    items_go_to: { id: "gm-jaf", title: "Garage Manager — Jaffna" } }),
  pos("parts-col", "Parts — Colombo", "store-col", { seat_type: "agent", holders: [] }),
  pos("ops", "Operations Watch", "ceo", { seat_type: "agent", layer: "system", holders: [] }),
];

const EDITOR = ["org_chart:read", "org_position:create", "org_position:rename", "org_position:move",
  "org_position:retire", "org_holder:appoint", "org_holder:end", "org_holder:find",
  "org_template:list", "org_template:read", "org_template:import"];

const entitlementFetches = (calls: Call[]) => calls.filter((c) => c.path === "/api/me/entitlements").length;

beforeEach(signIn);
afterEach(() => vi.restoreAllMocks());

async function select(name: RegExp): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole("button", { name }));
  return screen.findByRole("complementary", { name: /Position:/ });
}

describe("the organization chart", () => {
  it("draws two levels, collapses deeper ones to a count, and marks agents and vacancies", async () => {
    fakeServer({ "GET /api/org/chart": CHART, "GET /api/me/seats": { seats: [{ id: "ceo", title: "CEO" }], chosen: null } },
      ["org_chart:read"]);
    const { container } = renderApp("/org/chart");
    expect(await screen.findByRole("button", { name: /Garage Manager — Colombo/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Operations Watch.*AI · system/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Storekeeper — Colombo/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "+ 2 below" })[0]);
    expect(await screen.findByRole("button", { name: /Storekeeper — Colombo/ })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("finds a position, opens its branch and says where a vacancy's requests go", async () => {
    fakeServer({ "GET /api/org/chart": CHART }, ["org_chart:read"]);
    renderApp("/org/chart");
    await userEvent.type(await screen.findByLabelText("Find a position or person"), "jaffna store");
    await userEvent.click(screen.getByRole("button", { name: "Find" }));
    expect(await screen.findByText(/Nothing on the chart matches/)).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Find a position or person"));
    await userEvent.type(screen.getByLabelText("Find a position or person"), "Storekeeper — Jaffna");
    await userEvent.click(screen.getByRole("button", { name: "Find" }));
    const panel = await screen.findByRole("complementary", { name: "Position: Storekeeper — Jaffna" });
    expect(within(panel).getByText(/Its requests go to Garage Manager — Jaffna until someone is appointed/)).toBeInTheDocument();
  });

  it("lists the chart as text", async () => {
    fakeServer({ "GET /api/org/chart": CHART }, ["org_chart:read"]);
    renderApp("/org/chart");
    await userEvent.click(await screen.findByRole("tab", { name: "List" }));
    expect(screen.getByText(/vacant, requests go to Garage Manager — Jaffna/)).toBeInTheDocument();
    expect(screen.getByText(/agent \(system\)/)).toBeInTheDocument();
  });

  it("offers no changes to someone who may only read it", async () => {
    fakeServer({ "GET /api/org/chart": CHART }, ["org_chart:read"]);
    renderApp("/org/chart");
    const panel = await select(/Garage Manager — Colombo/);
    expect(within(panel).queryByRole("button", { name: /Appoint|Rename|Add a position|Retire|Import/ })).not.toBeInTheDocument();
  });

  it("lists the company's people with their positions, never their groups, and appoints by search", async () => {
    const calls = fakeServer({ "GET /api/org/chart": CHART,
      "GET /api/org/people": [
        { id: "u-gm-col", email: "gm-col@nissan.example", positions: ["Garage Manager — Colombo"] },
        { id: "u-new", email: "store.jaffna@nissan.example", positions: [] }],
      "GET /api/org/people?q=store.jaffna": [
        { id: "u-new", email: "store.jaffna@nissan.example", positions: [] }],
      "PUT /api/org/positions/store-jaf/holders/u-new": () => json({}, 201) }, EDITOR);
    renderApp("/org/chart");
    await userEvent.click(await screen.findByRole("button", { name: "+ 1 below" }));
    const panel = await select(/Storekeeper — Jaffna/);
    await userEvent.click(within(panel).getByRole("button", { name: "Appoint someone…" }));
    const found = await screen.findByRole("list", { name: "People found" });
    expect(within(found).getByRole("button", { name: /gm-col@nissan.example Garage Manager — Colombo/ })).toBeInTheDocument();
    expect(within(found).getByRole("button", { name: /store.jaffna@nissan.example No position yet/ })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Search people by email"), "store.jaffna");
    await waitFor(() => expect(within(screen.getByRole("list", { name: "People found" }))
      .queryByRole("button", { name: /gm-col@nissan.example/ })).not.toBeInTheDocument());
    await userEvent.click(within(screen.getByRole("list", { name: "People found" }))
      .getByRole("button", { name: /store.jaffna@nissan.example/ }));
    const before = entitlementFetches(calls);
    await userEvent.click(screen.getByRole("button", { name: "Appoint" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PUT" && c.path.endsWith("/holders/u-new"))).toBe(true));
    await waitFor(() => expect(entitlementFetches(calls)).toBeGreaterThan(before));
    expect(calls.some((c) => c.path.startsWith("/api/admin/principals"))).toBe(false);
  });

  it("offers no appointing without org_holder:find", async () => {
    fakeServer({ "GET /api/org/chart": CHART }, EDITOR.filter((c) => c !== "org_holder:find"));
    renderApp("/org/chart");
    const panel = await select(/Garage Manager — Colombo/);
    expect(within(panel).queryByRole("button", { name: "Appoint someone…" })).not.toBeInTheDocument();
  });

  it("shows the server's refusal when the caller acts in no seat", async () => {
    const reason = "act in a seat on the chart to appoint people to positions";
    fakeServer({ "GET /api/org/chart": CHART,
      "GET /api/org/people": () => json({ detail: reason }, 403) }, EDITOR);
    renderApp("/org/chart");
    await userEvent.click(await screen.findByRole("button", { name: "+ 1 below" }));
    const panel = await select(/Storekeeper — Jaffna/);
    await userEvent.click(within(panel).getByRole("button", { name: "Appoint someone…" }));
    expect(await screen.findByText(reason)).toBeInTheDocument();
  });

  it("moves a position and shows a reach refusal verbatim, keeping the dialog", async () => {
    const reason = "cannot move Garage Manager — Colombo: it is not beneath your seat";
    const calls = fakeServer({ "GET /api/org/chart": CHART,
      "PATCH /api/org/positions/gm-col": () => json({ detail: reason }, 403) }, EDITOR);
    renderApp("/org/chart");
    const panel = await select(/Garage Manager — Colombo/);
    await userEvent.click(within(panel).getByRole("button", { name: "Rename or move" }));
    await userEvent.selectOptions(screen.getByLabelText("Reports to"), "gm-jaf");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(reason)).toBeInTheDocument();
    expect(screen.getByLabelText("Reports to")).toHaveValue("gm-jaf");
    expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ reports_to: "gm-jaf" });
  });

  it("adds a position beneath the selected one", async () => {
    const calls = fakeServer({ "GET /api/org/chart": CHART,
      "POST /api/org/positions": { id: "new", title: "Service Advisor — Colombo 3" } }, EDITOR);
    renderApp("/org/chart");
    const panel = await select(/Garage Manager — Colombo/);
    await userEvent.click(within(panel).getByRole("button", { name: "Add a position beneath" }));
    await userEvent.type(screen.getByLabelText("Title"), "Service Advisor — Colombo 3");
    await userEvent.click(screen.getByRole("button", { name: "Add position" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST" && c.path === "/api/org/positions")).toBe(true));
    expect(calls.find((c) => c.path === "/api/org/positions")?.body).toEqual({ title: "Service Advisor — Colombo 3", reports_to: "gm-col" });
  });

  it("previews a template's positions and suggested groups, then imports beneath", async () => {
    const calls = fakeServer({ "GET /api/org/chart": CHART,
      "GET /api/org/templates": [{ key: "retail_chain", name: "Retail chain", version: 1, description: "", positions: 6, agent_seats: 2 }],
      "GET /api/org/templates/retail_chain": { key: "retail_chain", name: "Retail chain", version: 1, description: "", positions: [
        { key: "sm", title: "Store Manager", description: "", reports_to: null, seat_type: "human", pattern: null,
          layer: "business", responsibilities: [], suggested_groups: ["store_managers"] }] },
      "POST /api/org/templates/retail_chain/import": { template: "retail_chain@1", branch: "b", created: [
        { key: "sm", id: "x", title: "Store Manager", seat_type: "human", suggested_groups: ["store_managers"] }] },
    }, EDITOR);
    renderApp("/org/chart");
    const panel = await select(/^CEO/);
    await userEvent.click(within(panel).getByRole("button", { name: "Import a chart beneath…" }));
    await userEvent.click(await screen.findByRole("button", { name: /Retail chain/ }));
    expect(await screen.findByText("Suggested groups: store_managers")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Import beneath CEO" }));
    expect(await screen.findByText("Imported 1 positions.")).toBeInTheDocument();
    expect(calls.find((c) => c.path.endsWith("/import"))?.body).toEqual({ attach_to: "ceo" });
  });

  it("redirects someone without org_chart:read", async () => {
    fakeServer({}, []);
    renderApp("/org/chart");
    expect(await screen.findByRole("heading", { name: /Good (morning|afternoon|evening)/ })).toBeInTheDocument();
  });
});
