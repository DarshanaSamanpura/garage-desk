import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { fakeServer, json, page, renderApp, signIn, type Call } from "./server";
import type { Estimate, Job, JobDetail } from "../../src/types/garage";

vi.mock("../../src/lib/sse", () => ({ streamChat: () => ({ cancel: vi.fn() }) }));

const JOB: Job = { id: "j1", garage: "colombo", booking_id: null, customer_id: "c1", vehicle_id: "v1",
  complaint: "Brakes squeal", notes: null, status: "in_progress", assigned_to: "Kamal", mileage_in_km: 84210,
  opened_at: "2026-10-11T03:04:00Z", completed_at: null, closed_at: null, registration: "CAB-4521",
  vehicle: "Nissan X-Trail", customer_name: "Nimal Perera", advisor_id: "u1", advisor: "kumari@nissan.example",
  promised_at: null };
const DETAIL: JobDetail = { ...JOB, lines: [{ id: "l1", estimate_id: null, kind: "labour", description: "Inspect brakes",
  quantity: null, recorded_by: "u1", recorded_at: "2026-10-11T03:50:00Z" }], clocked_minutes: 95 };
const EST1: Estimate = { id: "e1", garage: "colombo", job_id: "j1", kind: "initial", description: "Front brake pads",
  amount: 19300, discount_pct: 0, status: "approved", approval_source: "in person", decided_at: "2026-10-11T03:10:00Z",
  raised_by: null, created_at: "2026-10-11T03:05:00Z" };
const EST2: Estimate = { ...EST1, id: "e2", kind: "supplementary", description: "Rear wiper motor seized",
  amount: 18500, status: "awaiting_customer", approval_source: null, decided_at: null };
const ADVISOR = ["job:list", "job:read", "job:record_work", "job:complete", "job:assign", "job:draft", "estimate:list",
  "estimate:read", "estimate:price", "estimate:apply_discount", "estimate:record_customer_approval", "estimate:create",
  "estimate:create_supplementary", "estimate:view_photo", "estimate:attach_photo", "customer:list", "customer:read",
  "customer:create", "vehicle:read", "job:check_in", "booking:list", "part_request:list"];

function jobRoutes(extra: Record<string, unknown> = {}) {
  return { "GET /api/jobs": [JOB, { ...JOB, id: "j2", registration: "WP-KX-2210", status: "open", assigned_to: null }],
    "GET /api/jobs/j1": DETAIL, "GET /api/jobs/j1/estimates": [EST1, EST2],
    "GET /api/estimates/e1": { ...EST1, customer_id: "c1", registration: "CAB-4521", photo_ids: [] },
    "GET /api/estimates/e2": { ...EST2, customer_id: "c1", registration: "CAB-4521", photo_ids: [] },
    "GET /api/part-requests": [], ...extra };
}
const posted = (calls: Call[], path: string) => calls.find((c) => c.method !== "GET" && c.path === path);

beforeEach(signIn);
afterEach(() => vi.restoreAllMocks());

describe("customers and vehicles", () => {
  it("lists every customer on opening, a page at a time (Decision 95)", async () => {
    const calls = fakeServer({
      "GET /api/customers": (_body: unknown, url: string) => (url.includes("cursor=")
        ? page([{ id: "c2", garage: "colombo", name: "Shanthi Jayasinghe", created_at: "x" }])
        : page([{ id: "c1", garage: "colombo", name: "Nimal Perera", created_at: "x" }], "after-nimal")),
    }, ADVISOR);
    renderApp("/customers");
    expect(await screen.findByRole("link", { name: "Nimal Perera" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByRole("link", { name: "Shanthi Jayasinghe" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nimal Perera" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
    const cursors = calls.filter((c) => c.path === "/api/customers").map((c) => new URL(c.url, "http://x").searchParams.get("cursor"));
    expect(cursors).toEqual([null, "after-nimal"]);
  });

  it("finds a customer and adds a new one", async () => {
    const calls = fakeServer({
      "GET /api/customers?q=Nimal": [{ id: "c1", garage: "colombo", name: "Nimal Perera", phone: "0771234567", created_at: "x" }],
      "POST /api/customers": { id: "c9", garage: "colombo", name: "Ayesha Fernando", created_at: "x" },
      "GET /api/customers/c9": { id: "c9", garage: "colombo", name: "Ayesha Fernando", created_at: "x", vehicles: [] },
    }, ADVISOR);
    renderApp("/customers");
    await userEvent.type(await screen.findByLabelText("Search customers by name, phone or plate", { selector: "main input" }), "Nimal");
    expect(await screen.findByRole("link", { name: "Nimal Perera" })).toHaveAttribute("href", "/customers/c1");
    await userEvent.click(screen.getByRole("button", { name: "New customer" }));
    await userEvent.type(screen.getByLabelText("Name"), "Ayesha Fernando");
    await userEvent.click(screen.getByRole("button", { name: "Add customer" }));
    expect(await screen.findByRole("heading", { name: /Ayesha Fernando/ })).toBeInTheDocument();
    expect(posted(calls, "/api/customers")?.body).toEqual({ name: "Ayesha Fernando", phone: null, email: null });
  });

  it("shows hidden contact details as dashes and checks a vehicle in", async () => {
    const calls = fakeServer({
      "GET /api/customers/c1": { id: "c1", garage: "colombo", name: "Nimal Perera", created_at: "x",
        vehicles: [{ id: "v1", garage: "colombo", customer_id: "c1", registration: "CAB-4521", make: "Nissan", model: "X-Trail" }] },
      "GET /api/vehicles/v1": { id: "v1", garage: "colombo", customer_id: "c1", registration: "CAB-4521", make: "Nissan",
        model: "X-Trail", history: [] },
      "POST /api/jobs": JOB, ...jobRoutes() }, ADVISOR);
    renderApp("/customers/c1");
    expect(await screen.findByText("Phone")).toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(3);
    await userEvent.click(screen.getByRole("link", { name: "CAB-4521" }));
    await userEvent.click(await screen.findByRole("button", { name: "Check in" }));
    await userEvent.type(screen.getByLabelText("What the customer said"), "Brakes squeal");
    await userEvent.type(screen.getByLabelText("Mileage (km)"), "84210");
    await userEvent.click(screen.getAllByRole("button", { name: "Check in" }).at(-1)!);
    expect(await screen.findByRole("region", { name: "Estimate 1" })).toBeInTheDocument();
    expect(posted(calls, "/api/jobs")?.body).toEqual({ vehicle_id: "v1", complaint: "Brakes squeal", mileage_in_km: 84210, booking_id: null });
  });

  it("checks a booking in", async () => {
    const calls = fakeServer({ "GET /api/bookings": [{ id: "b1", garage: "colombo", customer_id: "c1", vehicle_id: "v1",
      due_at: "2026-10-11T03:00:00Z", complaint: "40,000 km service", status: "booked" }], "POST /api/jobs": JOB, ...jobRoutes() }, ADVISOR);
    renderApp("/bookings");
    await userEvent.click(await screen.findByRole("button", { name: "Check in" }));
    await waitFor(() => expect(posted(calls, "/api/jobs")?.body).toMatchObject({ booking_id: "b1", vehicle_id: "v1" }));
  });

  it("opens the job card after checking a booking in, though the booking leaves the list", async () => {
    let checkedIn = false;
    fakeServer({ "GET /api/bookings": () => checkedIn ? [] : [{ id: "b1", garage: "colombo", customer_id: "c1", vehicle_id: "v1",
      due_at: "2026-10-11T03:00:00Z", complaint: "40,000 km service", status: "booked" }],
    "POST /api/jobs": () => { checkedIn = true; return JOB; }, ...jobRoutes(),
    // as on a real network: the bookings refresh lands, and the row leaves, before the other refreshes do
    "GET /api/inbox": () => checkedIn ? new Promise((resolve) => setTimeout(() => resolve([]), 100)) : [] },
    [...ADVISOR, "inbox:list"]);  // a real advisor's inbox count refreshes too
    renderApp("/bookings");
    await userEvent.click(await screen.findByRole("button", { name: "Check in" }));
    expect(await screen.findByRole("region", { name: "Estimate 1" })).toBeInTheDocument();
  });
});

describe("the job board and the job card", () => {
  it("shows jobs by stage and filters by mechanic", async () => {
    fakeServer(jobRoutes(), ADVISOR);
    const { container } = renderApp("/jobs");
    const working = await screen.findByRole("region", { name: "In the workshop" });
    expect(within(working).getByText("CAB-4521")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Checked in" })).getByText("WP-KX-2210")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.selectOptions(screen.getByLabelText("Mechanic"), "Kamal");
    expect(screen.queryByText("WP-KX-2210")).not.toBeInTheDocument();
  });

  it("shows money only where amounts are visible, records a phoned yes, and takes a large discount to the manager's route", async () => {
    const calls = fakeServer(jobRoutes({
      "POST /api/estimates/e2/decision": { ...EST2, status: "approved" },
      "PUT /api/estimates/e2/large-discount": () => json({ detail: "not permitted", capability: "estimate:apply_large_discount" }, 403),
    }), ADVISOR);
    const { container } = renderApp("/jobs/j1");
    const money = await screen.findByRole("complementary", { name: "Money on this job" });
    expect(within(money).getByText("LKR 37,800.00")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    const second = screen.getByRole("region", { name: "Estimate 2" });
    await userEvent.click(within(second).getByRole("button", { name: "Customer said yes" }));
    await waitFor(() => expect(posted(calls, "/api/estimates/e2/decision")?.body).toEqual({ approved: true, source: "advisor" }));
    await userEvent.click(within(second).getByRole("button", { name: "Apply a discount" }));
    await userEvent.type(screen.getByLabelText("Discount (%)"), "15");
    await userEvent.click(screen.getByRole("button", { name: "Apply the discount" }));
    expect(await screen.findByText("Not permitted: this needs estimate:apply_large_discount.")).toBeInTheDocument();
    expect(screen.getByLabelText("Discount (%)")).toHaveValue(15);
  });

  it("records work under an approved estimate and marks the job ready", async () => {
    const calls = fakeServer(jobRoutes({ "POST /api/jobs/j1/work": JOB, "POST /api/jobs/j1/complete": { ...JOB, status: "completed" } }), ADVISOR);
    renderApp("/jobs/j1");
    await userEvent.click(await screen.findByRole("button", { name: "Record work" }));
    await userEvent.type(screen.getByLabelText("What was done"), "Replaced front pads");
    await userEvent.selectOptions(screen.getByLabelText("Under"), "e1");
    await userEvent.click(screen.getByRole("button", { name: "Record it" }));
    await waitFor(() => expect(posted(calls, "/api/jobs/j1/work")?.body)
      .toEqual({ description: "Replaced front pads", kind: "labour", estimate_id: "e1" }));
    await userEvent.click(screen.getByRole("button", { name: "Work done — ready" }));
    await waitFor(() => expect(posted(calls, "/api/jobs/j1/complete")).toBeDefined());
  });

  it("shows a refused step in the server's words", async () => {
    fakeServer(jobRoutes({ "POST /api/jobs/j1/clock-on": () => json({ detail: "you are clocked on to WP-KX-2210 — clock off first" }, 409) }),
      [...ADVISOR, "job:clock_on"]);
    renderApp("/jobs/j1");
    await userEvent.click(await screen.findByRole("button", { name: "Clock on" }));
    expect(await screen.findByText("you are clocked on to WP-KX-2210 — clock off first")).toBeInTheDocument();
  });
});

describe("the workshop tablet", () => {
  const MECHANIC = ["job:list", "job:read", "job:record_work", "job:request_parts", "job:clock_on", "job:clock_off",
    "estimate:list", "estimate:read", "estimate:create_supplementary", "estimate:attach_photo", "estimate:view_photo", "stock:read"];
  const HIDDEN = (e: Estimate) => ({ ...e, amount: undefined, discount_pct: undefined });

  it("shows no prices or customer contact, and adds a photo to a finding", async () => {
    const calls = fakeServer(jobRoutes({
      "GET /api/jobs/j1/estimates": [HIDDEN(EST1), HIDDEN(EST2)],
      "GET /api/estimates/e2": { ...HIDDEN(EST2), customer_id: "c1", registration: "CAB-4521", photo_ids: [] },
      "POST /api/estimates/e2/photos": { id: "p1" },
    }), MECHANIC);
    const { container } = renderApp("/workshop/j1");
    expect(await screen.findByRole("heading", { name: "CAB-4521" })).toBeInTheDocument();
    expect(screen.queryByText(/LKR|18,500/)).not.toBeInTheDocument();
    expect(screen.queryByText("Nimal Perera")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clock on" })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    const finding = await screen.findByRole("region", { name: "Extra work found" });
    const file = new File([new Uint8Array([137, 80, 78, 71])], "wiper.png", { type: "image/png" });
    await userEvent.upload(within(finding).getByLabelText("Choose a photo"), file);
    await waitFor(() => expect(posted(calls, "/api/estimates/e2/photos")?.body).toEqual({ content_type: "image/png", content_base64: "iVBORw==" }));
  });

  it("asks the stores for a part found by search", async () => {
    const calls = fakeServer(jobRoutes({
      "GET /api/stock?q=BP": [{ id: "s1", garage: "colombo", part_no: "BP-100", name: "Front brake pads", category: null,
        on_hand: 6, reserved: 2, reorder_level: 4, preferred_supplier_id: null }],
      "POST /api/jobs/j1/parts": { id: "r1" },
    }), MECHANIC);
    renderApp("/workshop/j1");
    await userEvent.click(await screen.findByRole("button", { name: "Ask for parts" }));
    await userEvent.type(screen.getByLabelText("Search stock"), "BP");
    expect(await screen.findByRole("option", { name: "BP-100 Front brake pads · 4 free" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Ask the stores" }));
    await waitFor(() => expect(posted(calls, "/api/jobs/j1/parts")?.body).toEqual({ stock_item_id: "s1", quantity: 1 }));
  });
});
