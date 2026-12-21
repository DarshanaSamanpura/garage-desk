// The standard labour list (Decision 97): the list and the rates, planned labour on
// the job card, and an estimate priced from labour lines plus parts and other.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { fakeServer, page, renderApp, signIn, type Call } from "./server";
import type { Estimate, JobDetail, LabourOperation, LabourRate } from "../../src/types/garage";

vi.mock("../../src/lib/sse", () => ({ streamChat: () => ({ cancel: vi.fn() }) }));

const op = (code: string, name: string, hours: number): LabourOperation =>
  ({ id: code, code, name, hours, retired: false, updated_at: "2026-10-17T10:00:00Z" });
const PADS = op("BRK-01", "Replace front brake pads", 1);
const SCAN = op("DIA-01", "Diagnostic scan", 0.5);
const COLOMBO: LabourRate = { garage: "colombo", name: "Colombo", rate: 4500, set_at: "2026-10-17T10:00:00Z" };
const JAFFNA: LabourRate = { garage: "jaffna", name: "Jaffna", rate: null, set_at: null };
const JOB: JobDetail = { id: "j1", garage: "colombo", booking_id: null, customer_id: "c1", vehicle_id: "v1",
  complaint: "Brakes squeal", notes: null, status: "open", assigned_to: null, mileage_in_km: 52000,
  opened_at: "2026-10-17T03:04:00Z", completed_at: null, closed_at: null, registration: "LAB-0097",
  vehicle: "Nissan Sunny", customer_name: "Nimal Perera", advisor_id: "u1", advisor: "kumari@nissan.example",
  promised_at: null, lines: [], clocked_minutes: 0,
  planned_labour: [{ code: "BRK-01", name: "Replace front brake pads", hours: 1, retired: false, by_agent: true,
    planned_at: "2026-10-17T03:05:00Z" }] };
const DRAFT: Estimate = { id: "e1", garage: "colombo", job_id: "j1", kind: "initial", description: "Front brakes",
  amount: null, discount_pct: 0, status: "draft", approval_source: null, decided_at: null, raised_by: null,
  created_at: "2026-10-17T03:06:00Z", labour: [] };
const PRICED: Estimate = { ...DRAFT, amount: 12700, status: "awaiting_customer",
  labour: [{ code: "BRK-01", name: "Replace front brake pads", hours: 1, rate: 4500, amount: 4500 }] };

const MANAGER = ["labour:list", "labour:manage", "labour_rate:list", "labour_rate:set"];
const ADVISOR = ["job:list", "job:read", "job:draft", "job:plan_labour", "estimate:list", "estimate:read",
  "estimate:price", "estimate:create", "labour:list", "labour_rate:list"];

function jobRoutes(estimates: Estimate[], extra: Record<string, unknown> = {}) {
  return { "GET /api/jobs/j1": JOB, "GET /api/jobs/j1/estimates": estimates, "GET /api/part-requests": [],
    "GET /api/labour": [PADS, SCAN], "GET /api/labour-rates": [COLOMBO],
    ...Object.fromEntries(estimates.map((e) => [`GET /api/estimates/${e.id}`, { ...e, customer_id: "c1", registration: "LAB-0097", photo_ids: [] }])),
    ...extra };
}
const sent = (calls: Call[], method: string, path: string) => calls.find((c) => c.method === method && c.path === path);

beforeEach(signIn);
afterEach(() => vi.restoreAllMocks());

describe("the labour list", () => {
  it("lists operations a page at a time, adds and retires one, and sets a garage's rate", async () => {
    const calls = fakeServer({
      "GET /api/labour": page([PADS], "c1"),
      "GET /api/labour?cursor=c1": page([SCAN]),
      "GET /api/labour-rates": [COLOMBO, JAFFNA],
      "PUT /api/labour/BRK-02": op("BRK-02", "Replace brake discs", 1.5),
      "PUT /api/labour/BRK-01": { ...PADS, retired: true },
      "PUT /api/labour-rates/jaffna": { garage: "jaffna", rate: 4000 },
    }, MANAGER);
    const { container } = renderApp("/labour");
    expect(await screen.findByText("Replace front brake pads")).toBeInTheDocument();
    expect(screen.getByText("not set")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(screen.getByRole("button", { name: /Load more/ }));
    expect(await screen.findByText("Diagnostic scan")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Add an operation" }));
    await userEvent.type(screen.getByLabelText("Code"), "BRK-02");
    await userEvent.type(screen.getByLabelText("Operation"), "Replace brake discs");
    await userEvent.type(screen.getByLabelText("Standard hours"), "1.5");
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await waitFor(() => expect(sent(calls, "PUT", "/api/labour/BRK-02")?.body)
      .toEqual({ name: "Replace brake discs", hours: 1.5, retired: false }));

    await userEvent.click(screen.getByRole("button", { name: "Change BRK-01" }));
    await userEvent.selectOptions(screen.getByLabelText("In use"), "retired");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(sent(calls, "PUT", "/api/labour/BRK-01")?.body)
      .toEqual({ name: "Replace front brake pads", hours: 1, retired: true }));

    await userEvent.click(screen.getByRole("button", { name: "Set Jaffna's rate" }));
    await userEvent.type(screen.getByLabelText("LKR an hour"), "4000");
    await userEvent.click(screen.getByRole("button", { name: "Save the rate" }));
    await waitFor(() => expect(sent(calls, "PUT", "/api/labour-rates/jaffna")?.body).toEqual({ rate: 4000 }));
  });

  it("searches by code or name", async () => {
    const calls = fakeServer({ "GET /api/labour": [PADS, SCAN], "GET /api/labour?q=scan": [SCAN] }, ["labour:list"]);
    renderApp("/labour");
    await screen.findByText("Replace front brake pads");
    await userEvent.type(screen.getByLabelText("Search the labour list"), "scan");
    await waitFor(() => expect(screen.queryByText("Replace front brake pads")).not.toBeInTheDocument());
    expect(calls.some((c) => c.url.includes("q=scan"))).toBe(true);
  });

  it("is read-only for the workshop, with no rates", async () => {
    fakeServer({ "GET /api/labour": [PADS] }, ["labour:list", "job:list"]);
    renderApp("/labour");
    expect(await screen.findByText("Replace front brake pads")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add an operation" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change BRK-01" })).not.toBeInTheDocument();
    expect(screen.queryByText("Labour rates")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Labour list" })).toHaveAttribute("href", "/labour");
  });
});

describe("labour on the job card", () => {
  it("shows Intake's planned labour and changes the plan from the list", async () => {
    const calls = fakeServer(jobRoutes([], { "PUT /api/jobs/j1/planned-labour": { job_id: "j1", planned_labour: [] } }), ADVISOR);
    const { container } = renderApp("/jobs/j1");
    const planned = await screen.findByRole("region", { name: /^Planned labour/ });
    expect(within(planned).getByText("planned by Intake")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(within(planned).getByRole("button", { name: "Change the planned labour" }));
    await userEvent.click(await screen.findByRole("checkbox", { name: /DIA-01/ }));
    await userEvent.click(screen.getByRole("button", { name: "Save the plan" }));
    await waitFor(() => expect(sent(calls, "PUT", "/api/jobs/j1/planned-labour")?.body).toEqual({ codes: ["BRK-01", "DIA-01"] }));
  });

  it("prices an estimate from the planned labour at the garage's rate, plus parts and other", async () => {
    const calls = fakeServer(jobRoutes([DRAFT], { "PUT /api/estimates/e1/price": PRICED }), ADVISOR);
    renderApp("/jobs/j1");
    await userEvent.click(await screen.findByRole("button", { name: "Price it" }));
    const pads = await screen.findByRole("checkbox", { name: /BRK-01/ });
    expect(pads).toBeChecked();  // planned by Intake
    expect(screen.getByRole("checkbox", { name: /DIA-01/ })).not.toBeChecked();
    await userEvent.type(screen.getByLabelText("Parts and other (LKR)"), "8200");
    expect(screen.getByText("LKR 12,700.00")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save the price" }));
    await waitFor(() => expect(sent(calls, "PUT", "/api/estimates/e1/price")?.body).toEqual({ amount: 8200, labour: ["BRK-01"], fill_id: null }));
  });

  it("adds an estimate with its work, labour and parts", async () => {
    const calls = fakeServer(jobRoutes([], { "POST /api/jobs/j1/estimates": PRICED }), ADVISOR);
    renderApp("/jobs/j1");
    await userEvent.click(await screen.findByRole("button", { name: "Add an estimate" }));
    await userEvent.type(screen.getByLabelText("Work"), "Front brakes");
    await userEvent.type(await screen.findByLabelText("Parts and other (LKR)"), "8200");
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await waitFor(() => expect(sent(calls, "POST", "/api/jobs/j1/estimates")?.body)
      .toEqual({ description: "Front brakes", amount: 8200, labour: ["BRK-01"], fill_id: null }));
  });

  it("says when the garage has no rate yet", async () => {
    fakeServer(jobRoutes([DRAFT], { "GET /api/labour-rates": [{ ...COLOMBO, rate: null, set_at: null }] }), ADVISOR);
    renderApp("/jobs/j1");
    await userEvent.click(await screen.findByRole("button", { name: "Price it" }));
    expect(await screen.findByRole("note")).toHaveTextContent("No labour rate is set for colombo yet");
  });

  it("lists an estimate's labour lines; the workshop sees their hours, never the money", async () => {
    fakeServer(jobRoutes([PRICED]), ADVISOR);
    renderApp("/jobs/j1");
    const lines = await screen.findByRole("table", { name: "Labour on estimate 1" });
    expect(within(lines).getByText("4,500.00")).toBeInTheDocument();
    expect(within(lines).getByText("8,200.00")).toBeInTheDocument();  // parts and other
  });

  it("shows a foreman the hours alone", async () => {
    const hidden: Estimate = { ...PRICED, amount: undefined, labour: [{ code: "BRK-01", name: "Replace front brake pads", hours: 1 }] };
    delete hidden.amount;
    fakeServer(jobRoutes([hidden]), ["job:list", "job:read", "estimate:list", "estimate:read", "labour:list"]);
    renderApp("/jobs/j1");
    const lines = await screen.findByRole("table", { name: "Labour on estimate 1" });
    expect(within(lines).getByText("1 h")).toBeInTheDocument();
    expect(within(lines).queryByText(/4,500/)).not.toBeInTheDocument();
    expect(screen.queryByText("Parts and other")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change the planned labour" })).not.toBeInTheDocument();
  });
});
