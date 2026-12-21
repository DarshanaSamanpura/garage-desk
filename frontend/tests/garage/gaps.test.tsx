// Decision 82: the company in the top bar, the job board's advisor and promise,
// and supplier bills waiting to be recorded with their stored file.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { fakeServer, json, renderApp, signIn, type Call } from "./server";
import { plainDescription } from "../../src/pages/Access/words";
import type { Job, WaitingDocument } from "../../src/types/garage";

vi.mock("../../src/lib/sse", () => ({ streamChat: () => ({ cancel: vi.fn() }) }));

const COMPANY = { company: "Nissan", garages: [{ garage: "colombo", name: "Colombo" }, { garage: "jaffna", name: "Jaffna" }] };
const PAST = new Date(Date.now() - 3600_000).toISOString();
const JOB: Job = { id: "j1", garage: "colombo", booking_id: null, customer_id: "c1", vehicle_id: "v1", complaint: "Brakes",
  notes: null, status: "in_progress", assigned_to: "Kamal", mileage_in_km: null, opened_at: "2026-10-11T03:00:00Z",
  completed_at: null, closed_at: null, registration: "CAB-4521", vehicle: "Nissan X-Trail", customer_name: "Nimal Perera",
  advisor_id: "u-kumari", advisor: "kumari@nissan.example", promised_at: PAST };
const DOC: WaitingDocument = { id: "d1", garage: "colombo", filename: "cap-24151.png", content_type: "image/png", status: "read",
  reading: { supplier_name: "Colombo Auto Parts Ltd", bill_number: "CAP-24151", bill_date: "2026-10-09",
    purchase_order_ref: "46861739", total: 26000, lines: [{ description: "BP-100", quantity: 4, amount: 26000 }] },
  read_at: "x", uploaded_by: "a-parts", uploaded_at: "2026-10-11T05:00:00Z" };
const posted = (calls: Call[], path: string) => calls.find((c) => c.method !== "GET" && c.path === path);

beforeEach(signIn);
afterEach(() => vi.restoreAllMocks());

describe("the company in the top bar", () => {
  it("shows the company's name", async () => {
    fakeServer({ "GET /api/me/company": COMPANY }, []);
    renderApp("/");
    expect(await within(await screen.findByRole("banner")).findByText("Nissan")).toBeInTheDocument();
  });
});

describe("the advisor and the promise", () => {
  const ADVISOR = ["job:list", "job:read", "job:promise", "estimate:list", "vehicle:read", "job:check_in"];

  it("filters the board by advisor and marks a job past its promised time", async () => {
    fakeServer({ "GET /api/jobs": [JOB, { ...JOB, id: "j2", registration: "WP-KX-2210", advisor: "pradeep@nissan.example", promised_at: null }] }, ADVISOR);
    const { container } = renderApp("/jobs");
    expect(await screen.findByText(/1 past their promised time/)).toBeInTheDocument();
    expect(screen.getByText(/late ·/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.selectOptions(screen.getByLabelText("Advisor"), "pradeep@nissan.example");
    expect(screen.queryByText("CAB-4521")).not.toBeInTheDocument();
    expect(screen.getByText("WP-KX-2210")).toBeInTheDocument();
  });

  it("changes the promise from the job card and shows a refusal verbatim", async () => {
    const calls = fakeServer({ "GET /api/jobs/j1": { ...JOB, lines: [], clocked_minutes: 0 }, "GET /api/jobs/j1/estimates": [],
      "PUT /api/jobs/j1/promise": () => json({ detail: "give the time as ISO 8601, e.g. 2026-10-11T17:00" }, 422) }, ADVISOR);
    renderApp("/jobs/j1");
    expect(await screen.findByText(/— late/)).toBeInTheDocument();
    expect(screen.getByText(/advisor kumari@nissan.example/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Change the promise" }));
    const input = screen.getByLabelText("Ready by (Colombo time)");
    await userEvent.clear(input);
    await userEvent.type(input, "2026-10-12T09:30");
    await userEvent.click(screen.getByRole("button", { name: "Save the promise" }));
    expect(await screen.findByText("give the time as ISO 8601, e.g. 2026-10-11T17:00")).toBeInTheDocument();
    expect(posted(calls, "/api/jobs/j1/promise")?.body).toEqual({ promised_at: "2026-10-12T09:30" });
  });

  it("promises a time at check-in", async () => {
    const calls = fakeServer({
      "GET /api/vehicles/v1": { id: "v1", garage: "colombo", customer_id: "c1", registration: "CAB-4521", make: "Nissan", model: "X-Trail", history: [] },
      "POST /api/jobs": { ...JOB, promised_at: null }, "PUT /api/jobs/j1/promise": JOB,
      "GET /api/jobs/j1": { ...JOB, lines: [], clocked_minutes: 0 }, "GET /api/jobs/j1/estimates": [] }, ADVISOR);
    renderApp("/vehicles/v1");
    await userEvent.click(await screen.findByRole("button", { name: "Check in" }));
    await userEvent.type(screen.getByLabelText("Promised for, Colombo time (optional)"), "2026-10-11T17:00");
    await userEvent.click(screen.getAllByRole("button", { name: "Check in" }).at(-1)!);
    await waitFor(() => expect(posted(calls, "/api/jobs/j1/promise")?.body).toEqual({ promised_at: "2026-10-11T17:00" }));
  });
});

describe("supplier bills waiting to be recorded", () => {
  const STORE = ["supplier_bill:list", "supplier_bill:list_documents", "supplier_bill:view_document", "supplier_bill:upload",
    "supplier_bill:read_document", "supplier_bill:record", "supplier_bill:enter", "purchase_order:list"];

  it("lists what waits, and reviews one beside its stored file before recording it", async () => {
    const calls = fakeServer({ "GET /api/supplier-bills": [], "GET /api/bill-documents": [DOC],
      "GET /api/bill-documents/d1/file": () => new Response(new Uint8Array([137, 80, 78, 71]), { headers: { "Content-Type": "image/png" } }),
      "GET /api/purchase-orders": [{ id: "46861739-aaaa", supplier: "Colombo Auto Parts Ltd", total: 26000, status: "sent" }],
      "POST /api/supplier-bills/entered": { bill_number: "CAP-24151" } }, STORE);
    renderApp("/supplier-bills");
    const waiting = await screen.findByRole("region", { name: /Waiting to be recorded/ });
    await userEvent.click(await within(waiting).findByRole("link", { name: /Colombo Auto Parts Ltd · CAP-24151/ }));
    expect(await screen.findByRole("region", { name: "The document" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Read it again" })).toBeInTheDocument();     // already read
    expect(screen.getByLabelText("Bill number")).toHaveValue("CAP-24151");                 // the reading fills the form
    expect(await screen.findByText("The bill names this order.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Record the bill…" }));
    await userEvent.click(screen.getByRole("button", { name: "Record it" }));
    expect(await screen.findByText(/Recorded as bill CAP-24151/)).toBeInTheDocument();
    expect(posted(calls, "/api/supplier-bills/entered")?.body).toEqual({ purchase_order_id: "46861739-aaaa",
      bill_number: "CAP-24151", bill_date: "2026-10-09", total: 26000, document_id: "d1",
      lines: [{ description: "BP-100", quantity: 4, amount: 26000 }] });
    expect(calls.some((c) => c.path === "/api/bill-documents/d1/file")).toBe(true);
  });

  it("lets a company-wide seat say which garage a bill is for", async () => {
    const calls = fakeServer({ "GET /api/me/company": COMPANY,
      "POST /api/supplier-bills": { id: "d2", garage: "jaffna", filename: "b.png", content_type: "image/png", status: "uploaded", uploaded_at: "x" } }, STORE);
    renderApp("/supplier-bills/new");
    await userEvent.selectOptions(await screen.findByLabelText("For the garage"), "jaffna");
    await userEvent.upload(screen.getByLabelText("Choose the bill"), new File([new Uint8Array([137, 80, 78, 71])], "b.png", { type: "image/png" }));
    await waitFor(() => expect(posted(calls, "/api/supplier-bills")?.body).toMatchObject({ garage: "jaffna", filename: "b.png" }));
  });
});

describe("capability descriptions", () => {
  it("read without the docstrings' code marks", () => {
    expect(plainDescription("an ``sms`` decision needs the reply")).toBe("an sms decision needs the reply");
    expect(plainDescription("Invoices: ``open`` or ``overdue``")).toBe("Invoices: open or overdue");
  });
});
