import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { fakeServer, renderApp, signIn, type Call } from "./server";
import type { CustomerMessage, GarageSummary, JobDetail } from "../../src/types/garage";

vi.mock("../../src/lib/sse", () => ({ streamChat: () => ({ cancel: vi.fn() }) }));

const REPLY: CustomerMessage = { id: "m2", garage: "colombo", customer_id: "c1", channel: "sms", direction: "in", kind: "message",
  job_id: "j1", estimate_id: "e2", address: "0771234567", subject: null, body: "YES", status: "received", actor_id: null,
  created_at: "2026-10-11T05:12:00Z" };
const SENT: CustomerMessage = { ...REPLY, id: "m1", direction: "out", kind: "estimate", status: "stubbed",
  body: "Replacing the wiper motor costs LKR 18,500. Reply YES to go ahead.\n\n— Nissan Colombo (written with our assistant)" };
const SUMMARY: GarageSummary = { week: "2026-10-05 to 2026-10-11", jobs: { opened: 14, completed: 11, closed: 9, open_now: 12 },
  invoiced: 512400, hours_clocked: 61.5, invoiced_per_clocked_hour: 8331.71, invoices_issued: 11, collected: { card: 300000, cash: 120000 },
  waiting_on_parts: 2, waiting_on_customer: 3, overdue_invoices: 1, overdue_amount: 22600 };
const JOB: JobDetail = { id: "j1", garage: "colombo", booking_id: null, customer_id: "c1", vehicle_id: "v1", complaint: "Brakes",
  notes: null, status: "completed", assigned_to: "Kamal", mileage_in_km: null, opened_at: "2026-10-11T03:00:00Z", completed_at: null,
  closed_at: null, registration: "CAB-4521", vehicle: "Nissan X-Trail", customer_name: "Nimal Perera", lines: [], clocked_minutes: 0,
  advisor_id: null, advisor: null, promised_at: null };
const posted = (calls: Call[], path: string) => calls.find((c) => c.method !== "GET" && c.path === path);

beforeEach(signIn);
afterEach(() => vi.restoreAllMocks());

describe("messages", () => {
  it("lists messages, marks the stub and the assistant's label, records a tester's reply and reads it", async () => {
    const calls = fakeServer({ "GET /api/messages": [REPLY, SENT], "POST /api/sms/inbound": { id: "m3" },
      "POST /api/messages/m2/classify": { message_id: "m2", verdict: "yes" } },
    ["customer_message:list", "customer_message:receive", "customer_message:classify_reply", "job:read"]);
    const { container } = renderApp("/customer-messages");
    expect(await screen.findByText("SMS stub")).toBeInTheDocument();
    expect(screen.getByText(/Nissan Colombo \(written with our assistant\)/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(screen.getByRole("button", { name: "Read the reply" }));
    expect(await screen.findByText("Read as: yes")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Customer replied…" }));
    await userEvent.type(screen.getByLabelText("From phone"), "0771234567");
    await userEvent.type(screen.getByLabelText("What they wrote"), "YES");
    await userEvent.click(screen.getByRole("button", { name: "Record the reply" }));
    await waitFor(() => expect(posted(calls, "/api/sms/inbound")?.body).toEqual({ phone: "0771234567", body: "YES" }));
  });

  it("texts the customer from the job card, as written, and tells them the car is ready", async () => {
    const calls = fakeServer({ "GET /api/jobs/j1": JOB, "GET /api/jobs/j1/estimates": [], "GET /api/messages": [],
      "POST /api/customers/c1/sms": {}, "POST /api/jobs/j1/notify-ready": {} },
    ["job:read", "estimate:list", "customer_message:list", "customer:sms", "customer:notify_ready"]);
    renderApp("/jobs/j1");
    await userEvent.click(await screen.findByRole("tab", { name: "Messages" }));
    await userEvent.click(screen.getByRole("button", { name: "Text the customer" }));
    await userEvent.type(screen.getByLabelText("Message"), "Your car is ready from 4pm.");
    await userEvent.click(screen.getByRole("button", { name: "Send the text" }));
    await waitFor(() => expect(posted(calls, "/api/customers/c1/sms")?.body).toEqual({ body: "Your car is ready from 4pm.", job_id: "j1" }));
    await userEvent.click(screen.getByRole("button", { name: "Tell them it's ready" }));
    expect(await screen.findByText("The customer has been told.")).toBeInTheDocument();
  });
});

describe("reports", () => {
  it("shows the week's figures, including invoiced per clocked hour", async () => {
    fakeServer({ "GET /api/reports/garage-summary": SUMMARY }, ["report:garage_summary", "report:export_csv", "invoice:list"]);
    const { container } = renderApp("/reports");
    expect(await screen.findByText("8,331.71")).toBeInTheDocument();
    expect(screen.getByText("512,400.00")).toBeInTheDocument();
    expect(screen.getByText("420,000.00")).toBeInTheDocument();
    // only the exports whose list the seat may read (finance: invoices, not jobs or stock)
    expect(screen.getByRole("button", { name: "Invoices" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Stock" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Jobs on the board" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("homes by capability", () => {
  const ADVISOR = ["inbox:list", "booking:list", "job:list", "job:check_in", "customer_message:list"];
  const FINANCE = ["inbox:list", "invoice:list", "supplier_bill:list", "payment:take", "report:garage_summary"];

  it("gives an advisor's seat arrivals, jobs and replies — and no money", async () => {
    fakeServer({ "GET /api/bookings": [{ id: "b1", garage: "colombo", customer_id: "c1", vehicle_id: "v1",
      due_at: "2026-10-11T03:00:00Z", complaint: "40,000 km service", status: "booked" }],
    "GET /api/jobs": [{ ...JOB, status: "open" }], "GET /api/messages": [REPLY] }, ADVISOR);
    const { container } = renderApp("/");
    expect(await screen.findByRole("region", { name: "Arriving today" })).toBeInTheDocument();
    expect(within(await screen.findByRole("region", { name: "Customers replied" })).getByText(/“YES”/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Check in a vehicle" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Money" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("gives a finance seat money and the week — and no workshop", async () => {
    fakeServer({ "GET /api/invoices": [{ id: "i1", garage: "colombo", number: "COL-0042", job_id: "j1", customer_id: "c1",
      total: 42600, issued_by: "u", issued_at: "x", due_on: "2026-10-01", owed: 22600 }],
    "GET /api/supplier-bills": [], "GET /api/reports/garage-summary": SUMMARY }, FINANCE);
    renderApp("/");
    const money = await screen.findByRole("region", { name: "Money" });
    expect(await within(money).findByText("overdue on 1 invoices")).toBeInTheDocument();
    expect(await screen.findByRole("region", { name: "This week" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Arriving today" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Jobs" })).not.toBeInTheDocument();
  });
});
