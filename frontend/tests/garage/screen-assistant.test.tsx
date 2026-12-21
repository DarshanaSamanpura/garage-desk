// The Screen Assistant in Garage Desk (Decisions 105–107, 110): the Assistant panel's
// "This screen" part, the screen it is told about, and the price dialog it fills from
// the ask box at the dialog's foot, saved with the fill's id.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { fakeServer, renderApp, signIn, type Call } from "./server";
import type { SseHandlers } from "../../src/lib/sse";
import { useUi } from "../../src/store/ui";
import type { Estimate, JobDetail, LabourOperation, LabourRate } from "../../src/types/garage";
import type { ScreenDescription } from "../../src/types/screen";

const stream = vi.hoisted(() => vi.fn());
vi.mock("../../src/lib/sse", () => ({ streamChat: stream }));

const op = (code: string, name: string, hours: number): LabourOperation =>
  ({ id: code, code, name, hours, retired: false, updated_at: "2026-10-17T10:00:00Z" });
const COLOMBO: LabourRate = { garage: "colombo", name: "Colombo", rate: 4500, set_at: "2026-10-17T10:00:00Z" };
const JOB: JobDetail = { id: "j1", garage: "colombo", booking_id: null, customer_id: "c1", vehicle_id: "v1",
  complaint: "Brakes squeal", notes: null, status: "open", assigned_to: null, mileage_in_km: 52000,
  opened_at: "2026-10-17T03:04:00Z", completed_at: null, closed_at: null, registration: "LAB-0097",
  vehicle: "Nissan Sunny", customer_name: "Nimal Perera", advisor_id: "u1", advisor: "kumari@nissan.example",
  promised_at: null, lines: [], clocked_minutes: 0, planned_labour: [] };
const DRAFT: Estimate = { id: "e1", garage: "colombo", job_id: "j1", kind: "initial", description: "Front brakes",
  amount: null, discount_pct: 0, status: "draft", approval_source: null, decided_at: null, raised_by: null,
  created_at: "2026-10-17T03:06:00Z", labour: [] };

const ADVISOR = ["job:list", "job:read", "estimate:list", "estimate:read", "estimate:price", "estimate:create",
  "labour:list", "labour_rate:list"];
const ASKS = [...ADVISOR, "org_screen_assistant:ask"];

function routes(extra: Record<string, unknown> = {}) {
  return { "GET /api/jobs/j1": JOB, "GET /api/jobs/j1/estimates": [DRAFT], "GET /api/part-requests": [],
    "GET /api/labour": [op("BRK-01", "Replace front brake pads", 1), op("DIA-01", "Diagnostic scan", 0.5)],
    "GET /api/labour-rates": [COLOMBO],
    "GET /api/estimates/e1": { ...DRAFT, customer_id: "c1", registration: "LAB-0097", photo_ids: [] }, ...extra };
}
const sent = (calls: Call[], method: string, path: string) => calls.find((c) => c.method === method && c.path === path);

/** The handlers and screen of the latest message sent to the Screen Assistant. */
function lastAsk(): { handlers: SseHandlers; screen: ScreenDescription } {
  const [, , handlers, options] = stream.mock.calls[stream.mock.calls.length - 1] as
    [string, string, SseHandlers, { screen: ScreenDescription }];
  return { handlers, screen: options.screen };
}

async function ask(text: string): Promise<void> {
  await userEvent.type(screen.getByLabelText("Message to the Screen Assistant"), text);
  await userEvent.click(screen.getByRole("button", { name: "Send" }));
}

beforeEach(() => {
  signIn();
  useUi.setState({ assistantOpen: false });  // a store shared across tests
  stream.mockReset();
  stream.mockReturnValue({ cancel: vi.fn() });
});
afterEach(() => vi.restoreAllMocks());

describe("the Assistant panel", () => {
  it("opens on This screen and tells the assistant the page, the job and only the menu this person sees", async () => {
    fakeServer(routes(), ASKS);
    const { container } = renderApp("/jobs/j1");
    await screen.findByText("LAB-0097");
    await userEvent.click(screen.getByRole("button", { name: /Assistant/ }));
    const panel = screen.getByRole("complementary", { name: "Assistant" });
    expect(within(panel).getByRole("button", { name: "This screen" })).toHaveAttribute("aria-pressed", "true");
    await ask("How do I price this?");
    const told = lastAsk().screen;
    expect(told.page).toBe("/jobs/j1");
    expect(told.record).toEqual({ type: "job", id: "j1", title: "LAB-0097 · Nissan Sunny" });
    expect(told.menu).toContainEqual({ label: "Workshop → Job board", path: "/jobs" });
    expect(told.menu?.some((m) => m.path.startsWith("/admin"))).toBe(false);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("shows only the part chosen, keeping the other mounted", async () => {
    fakeServer(routes(), ASKS);
    renderApp("/jobs/j1");
    await screen.findByText("LAB-0097");
    await userEvent.click(screen.getByRole("button", { name: /Assistant/ }));
    const panel = screen.getByRole("complementary", { name: "Assistant" });
    const part = (name: string): Element | null => panel.querySelector(`[data-part="${name}"]`);
    expect(part("screen")).not.toHaveAttribute("hidden");
    expect(part("agents")).toHaveAttribute("hidden");
    // a hidden part must not be flex: Tailwind's display would override the hidden attribute
    expect(part("agents")).not.toHaveClass("flex");
    await userEvent.click(within(panel).getByRole("button", { name: "My agents" }));
    expect(part("screen")).toHaveAttribute("hidden");
    expect(part("screen")).not.toHaveClass("flex");
    expect(part("agents")).not.toHaveAttribute("hidden");
    expect(part("agents")).toHaveClass("flex");
  });

  it("offers only My agents to someone who may not ask the Screen Assistant", async () => {
    fakeServer(routes(), ADVISOR);
    renderApp("/jobs/j1");
    await screen.findByText("LAB-0097");
    await userEvent.click(screen.getByRole("button", { name: /Assistant/ }));
    const panel = screen.getByRole("complementary", { name: "Assistant" });
    expect(within(panel).queryByRole("button", { name: "This screen" })).not.toBeInTheDocument();
    expect(within(panel).queryByLabelText("Message to the Screen Assistant")).not.toBeInTheDocument();
  });
});

describe("filling the price dialog", () => {
  async function openAndFill(): Promise<void> {
    await userEvent.click(await screen.findByRole("button", { name: "Price it" }));
    await screen.findByRole("checkbox", { name: /BRK-01/ });
    await ask("front pads and a scan, 8200 in parts");
    expect(lastAsk().screen.form).toEqual({ id: "estimate_price", title: "Price an estimate", fields: [
      { name: "labour", label: "Labour (codes from the standard list)", value: "", typed_by_person: false },
      { name: "other", label: "Parts and other (LKR)", value: "", typed_by_person: false }] });
    act(() => lastAsk().handlers.onFill?.({ fill_id: "f1", form_id: "estimate_price", fields: {
      labour: { value: "BRK-01, DIA-01", source: "the labour list" },
      other: { value: 8200, source: "the stock list" } } }));
  }

  it("fills it from the ask box: ticks the labour, tints what it filled, and saves with the fill's id", async () => {
    const calls = fakeServer(routes({ "PUT /api/estimates/e1/price": { ...DRAFT, amount: 14950 } }), ASKS);
    renderApp("/jobs/j1");
    await openAndFill();
    expect(screen.getByRole("checkbox", { name: /BRK-01/ })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /DIA-01/ })).toBeChecked();
    const parts = screen.getByLabelText("Parts and other (LKR)");
    expect(parts).toHaveValue(8200);
    expect(parts.className).toContain("--ds-fill");
    expect(screen.getByText(/— from the stock list/)).toBeInTheDocument();
    await userEvent.clear(parts);
    await userEvent.type(parts, "9000");
    expect(parts.className).not.toContain("--ds-fill");  // the person's own now
    await userEvent.click(screen.getByRole("button", { name: "Save the price" }));
    await waitFor(() => expect(sent(calls, "PUT", "/api/estimates/e1/price")?.body)
      .toEqual({ amount: 9000, labour: ["BRK-01", "DIA-01"], fill_id: "f1" }));
  });

  it("puts the form back with Undo fill, once the server has recorded it", async () => {
    const calls = fakeServer(routes({ "POST /api/screen/fills/f1/undo": { fill_id: "f1", undone_at: "2026-10-21T10:00:00Z" } }), ASKS);
    renderApp("/jobs/j1");
    await openAndFill();
    await userEvent.click(screen.getByRole("button", { name: "Undo fill" }));
    await waitFor(() => expect(sent(calls, "POST", "/api/screen/fills/f1/undo")).toBeTruthy());
    expect(await screen.findByText("Undone — the form is back as it was.")).toBeInTheDocument();
    expect(screen.getByLabelText("Parts and other (LKR)")).not.toHaveValue();
    expect(screen.getByRole("checkbox", { name: /DIA-01/ })).not.toBeChecked();
  });

  it("has no ask box for someone who may not ask", async () => {
    fakeServer(routes(), ADVISOR);
    renderApp("/jobs/j1");
    await userEvent.click(await screen.findByRole("button", { name: "Price it" }));
    await screen.findByRole("checkbox", { name: /BRK-01/ });
    expect(screen.queryByLabelText("Message to the Screen Assistant")).not.toBeInTheDocument();
  });
});
