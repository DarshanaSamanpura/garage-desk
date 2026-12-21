import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { entitlements, fakeServer, json, page, renderApp, signIn, type Call } from "./server";
import type { InvoiceDetail } from "../../src/types/garage";

vi.mock("../../src/lib/sse", () => ({ streamChat: () => ({ cancel: vi.fn() }) }));

const INVOICE: InvoiceDetail = { id: "i1", garage: "colombo", number: "COL-0042", job_id: "j1", customer_id: "c1", total: 42600,
  issued_by: "u1", issued_at: "2026-10-10T10:00:00Z", due_on: "2026-10-01", owed: 22600,
  lines: [{ description: "Full service", amount: 42600 }],
  entries: [{ id: "x1", kind: "payment", amount: 20000, method: "card", reason: null, recorded_at: "2026-10-10T10:05:00Z" }],
  due_changes: [] };
const FINANCE = ["invoice:list", "invoice:read", "invoice:set_due", "payment:take", "credit_note:issue", "refund:issue", "debt:write_off",
  "invoice:send_reminder", "customer:send_statement", "document:render_pdf", "cashup:list", "cashup:close",
  "supplier_bill:list", "payable:pay", "supplier_bill:upload", "supplier_bill:read_document", "supplier_bill:record", "supplier_bill:enter", "purchase_order:list"];
const posted = (calls: Call[], path: string) => calls.find((c) => c.method !== "GET" && c.path === path);

beforeEach(signIn);
afterEach(() => vi.restoreAllMocks());

describe("invoices", () => {
  it("lists what is owed, marking overdue, with the total owed", async () => {
    fakeServer({ "GET /api/invoices": [INVOICE] }, FINANCE);
    const { container } = renderApp("/invoices");
    expect(await screen.findByRole("link", { name: "COL-0042" })).toHaveAttribute("href", "/invoices/i1");
    expect(screen.getByText(/overdue/)).toBeInTheDocument();
    expect(screen.getAllByText("22,600.00")).toHaveLength(2);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("totals what is owed over every invoice, not just the page shown", async () => {
    const second = { ...INVOICE, id: "i2", number: "COL-0043", owed: 1000 };
    fakeServer({
      "GET /api/invoices": (_body: unknown, url: string) => (new URL(url, "http://x").searchParams.get("limit") === "200"
        ? page([INVOICE, second]) : page([INVOICE], "after-0042")),
    }, FINANCE);
    renderApp("/invoices");
    expect(await screen.findByRole("link", { name: "COL-0042" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "COL-0043" })).not.toBeInTheDocument();
    expect(await screen.findByText("23,600.00")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Load more" })).toBeInTheDocument();
  });

  it("takes a payment of what is owed by default", async () => {
    const calls = fakeServer({ "GET /api/invoices/i1": INVOICE, "POST /api/invoices/i1/payments": {} }, FINANCE);
    const { container } = renderApp("/invoices/i1");
    expect(await screen.findByText("LKR 22,600.00")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(screen.getByRole("button", { name: "Take a payment" }));
    await userEvent.selectOptions(screen.getByLabelText("How"), "cash");
    await userEvent.click(screen.getByRole("button", { name: "Record the payment" }));
    await waitFor(() => expect(posted(calls, "/api/invoices/i1/payments")?.body).toEqual({ amount: 22600, method: "cash" }));
  });

  it("changes the due date with a reason, and lists each change", async () => {
    const calls = fakeServer({ "GET /api/invoices/i1": INVOICE, "PUT /api/invoices/i1/due": {} }, FINANCE);
    const { unmount } = renderApp("/invoices/i1");
    await userEvent.click(await screen.findByRole("button", { name: "Change due date…" }));
    expect(screen.getByLabelText("Due on")).toHaveValue("2026-10-01");
    await userEvent.clear(screen.getByLabelText("Due on"));
    await userEvent.type(screen.getByLabelText("Due on"), "2026-11-15");
    await userEvent.type(screen.getByLabelText("Why"), "Agreed 45 days");
    await userEvent.click(screen.getByRole("button", { name: "Change the due date" }));
    await waitFor(() => expect(posted(calls, "/api/invoices/i1/due")?.body)
      .toEqual({ due_on: "2026-11-15", reason: "Agreed 45 days" }));
    unmount();

    const moved = { ...INVOICE, due_on: "2026-11-15", due_changes: [{ from_on: "2026-10-01", to_on: "2026-11-15",
      reason: "Agreed 45 days", changed_by: "u2", changed_at: "2026-10-12T09:00:00Z" }] };
    fakeServer({ "GET /api/invoices/i1": moved }, FINANCE);
    const { container } = renderApp("/invoices/i1");
    expect(await screen.findByText(/Agreed 45 days/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Due date changes/ })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("offers no due-date change without the capability, or once nothing is owed", async () => {
    fakeServer({ "GET /api/invoices/i1": INVOICE }, FINANCE.filter((c) => c !== "invoice:set_due"));
    const { unmount } = renderApp("/invoices/i1");
    expect(await screen.findByText("LKR 22,600.00")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change due date…" })).not.toBeInTheDocument();
    unmount();
    fakeServer({ "GET /api/invoices/i1": { ...INVOICE, owed: 0 } }, FINANCE);
    renderApp("/invoices/i1");
    expect(await screen.findByText("Settled")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change due date…" })).not.toBeInTheDocument();
  });

  it("makes a write-off read as final, and shows a refusal verbatim with the reason kept", async () => {
    fakeServer({ "GET /api/invoices/i1": INVOICE,
      "POST /api/invoices/i1/write-off": () => json({ detail: "not permitted", capability: "debt:write_off" }, 403) }, FINANCE);
    renderApp("/invoices/i1");
    await userEvent.click(await screen.findByRole("button", { name: "Write off…" }));
    await userEvent.type(screen.getByLabelText("Why"), "Customer left the country");
    await userEvent.click(screen.getByRole("button", { name: "Write it off — it cannot be undone" }));
    expect(await screen.findByText("Not permitted: this needs debt:write_off.")).toBeInTheDocument();
    expect(screen.getByLabelText("Why")).toHaveValue("Customer left the country");
  });

  it("credits a paid invoice, then refunds only what was overpaid", async () => {
    const paidUp = { ...INVOICE, owed: 0, entries: [{ ...INVOICE.entries[0], amount: 42600 }] };
    const calls = fakeServer({ "GET /api/invoices/i1": paidUp, "POST /api/invoices/i1/credit-notes": {} }, FINANCE);
    const { unmount } = renderApp("/invoices/i1");
    await userEvent.click(await screen.findByRole("button", { name: "Credit note…" }));
    expect(screen.queryByRole("button", { name: "Refund…" })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Amount (LKR)"), "5000");
    await userEvent.type(screen.getByLabelText("Why"), "Charged for a filter not fitted");
    await userEvent.click(screen.getByRole("button", { name: "Issue the credit note — it cannot be undone" }));
    await waitFor(() => expect(posted(calls, "/api/invoices/i1/credit-notes")?.body)
      .toEqual({ amount: 5000, reason: "Charged for a filter not fitted" }));
    unmount();

    const credited = { ...paidUp, owed: -5000, entries: [...paidUp.entries,
      { id: "x2", kind: "credit_note" as const, amount: 5000, method: null, reason: "Charged for a filter not fitted", recorded_at: "2026-10-11T10:00:00Z" }] };
    const later = fakeServer({ "GET /api/invoices/i1": credited, "POST /api/invoices/i1/refunds": {} }, FINANCE);
    renderApp("/invoices/i1");
    expect(await screen.findByText("5,000.00 to refund")).toBeInTheDocument();
    expect(screen.getByText("Credit notes")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Refund…" }));
    expect(screen.getByLabelText("Amount (LKR)")).toHaveValue(5000);
    await userEvent.selectOptions(screen.getByLabelText("How"), "card");
    await userEvent.type(screen.getByLabelText("Why"), "Filter not fitted");
    await userEvent.click(screen.getByRole("button", { name: "Refund — it cannot be undone" }));
    await waitFor(() => expect(posted(later, "/api/invoices/i1/refunds")?.body)
      .toEqual({ amount: 5000, method: "card", reason: "Filter not fitted" }));
  });

  it("says a reminder emails the customer before sending it", async () => {
    const calls = fakeServer({ "GET /api/invoices/i1": INVOICE, "POST /api/invoices/i1/reminder": {} }, FINANCE);
    renderApp("/invoices/i1");
    await userEvent.click(await screen.findByRole("button", { name: "Remind them…" }));
    expect(screen.getByText(/emails the customer now about the LKR 22,600.00 owed/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Email the reminder" }));
    await waitFor(() => expect(posted(calls, "/api/invoices/i1/reminder")).toBeDefined());
  });
});

describe("cash-up", () => {
  it("counts the drawer by note and coin, and shows the server's difference refusal", async () => {
    const reason = "the cash is -500.00 against what was taken — give a reason";
    const calls = fakeServer({ "GET /api/cashups": [], "POST /api/cashups": () => json({ detail: reason }, 422),
      "GET /api/cashups/preview": { garage: "colombo", day: "2026-10-12", closed: false, cash_in: 11000, card_in: 31990,
        bank_in: 0, cash_out: 200, expected_cash: 10800 } }, FINANCE);
    const { container } = renderApp("/cashups");
    // the takings are shown before the count (Decision 87)
    expect(await screen.findByText("LKR 10,800.00")).toBeInTheDocument();
    await userEvent.type(await screen.findByLabelText("Number of 5000 rupee notes or coins"), "2");
    await userEvent.type(screen.getByLabelText("Number of 100 rupee notes or coins"), "3");
    expect(screen.getByText("LKR 10,300.00")).toBeInTheDocument();
    expect(screen.getByText(/LKR 500.00 short/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(screen.getByRole("button", { name: "Close the day…" }));
    expect(screen.getByText(/no more payments or refunds can be taken in this garage today/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Close it — it is final" }));
    expect(await screen.findByText(reason)).toBeInTheDocument();
    expect(posted(calls, "/api/cashups")?.body).toMatchObject({ counted_cash: null, notes: { "5000": 2, "100": 3 }, reason: null });
  });

  it("asks a company-wide seat for the garage before its takings, and a garage seat for nothing", async () => {
    const two = { company: "Nissan", garages: [{ garage: "colombo", name: "Colombo" }, { garage: "jaffna", name: "Jaffna" }] };
    const takings = { garage: "jaffna", day: "2026-10-12", closed: false, cash_in: 4000, card_in: 0, bank_in: 0,
      cash_out: 0, expected_cash: 4000 };
    // the company arrives after the entitlements, as it can in a browser: still nothing asked before the choice
    const slowCompany = () => new Promise((resolve) => setTimeout(() => resolve(json(two)), 300));
    const calls = fakeServer({ "GET /api/cashups": [], "GET /api/me/company": slowCompany, "GET /api/cashups/preview": takings }, FINANCE);
    renderApp("/cashups");
    const choose = await screen.findByLabelText("Garage");
    expect(screen.getByText(/Choose the garage whose day you are closing/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close the day…" })).toBeDisabled();
    expect(calls.some((c) => c.path === "/api/cashups/preview")).toBe(false);  // nothing asked before the choice
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await userEvent.selectOptions(choose, "jaffna");
    expect(await screen.findByText("LKR 4,000.00")).toBeInTheDocument();
    expect(calls.find((c) => c.path === "/api/cashups/preview")?.url).toContain("garage=jaffna");
    expect(screen.getByRole("button", { name: "Close the day…" })).toBeEnabled();
  });

  it("closes a garage seat's own day with no garage to choose", async () => {
    const two = { company: "Nissan", garages: [{ garage: "colombo", name: "Colombo" }, { garage: "jaffna", name: "Jaffna" }] };
    fakeServer({ "GET /api/cashups": [], "GET /api/me/company": two,
      "GET /api/me/entitlements": entitlements(FINANCE, { row_filters: { cashup: { any_of: [], all_of: [{ field: "garage", op: "eq", value: "colombo" }] } } }),
      "GET /api/cashups/preview": { garage: "colombo", day: "2026-10-12", closed: false, cash_in: 11000, card_in: 0,
        bank_in: 0, cash_out: 0, expected_cash: 11000 } }, FINANCE);
    renderApp("/cashups");
    expect(await screen.findByText("LKR 11,000.00")).toBeInTheDocument();
    expect(screen.queryByLabelText("Garage")).not.toBeInTheDocument();
  });

  it("will not close a day that is already closed", async () => {
    fakeServer({ "GET /api/cashups": [], "GET /api/cashups/preview": { garage: "colombo", day: "2026-10-12", closed: true,
      cash_in: 0, card_in: 0, bank_in: 0, cash_out: 0, expected_cash: 0 } }, FINANCE);
    renderApp("/cashups");
    expect(await screen.findByText(/This day is already closed/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close the day…" })).toBeDisabled();
  });
});

describe("supplier bills", () => {
  it("pays a bill only through a button that says it is final", async () => {
    const calls = fakeServer({ "GET /api/supplier-bills": [{ id: "b1", garage: "colombo", supplier_id: "s", purchase_order_id: "po1",
      document_id: "d1", bill_number: "CAP-24151", bill_date: "2026-10-09", total: 26780, recorded_by: "a", recorded_at: "x",
      supplier: "Colombo Auto Parts Ltd", outstanding: 26780 }], "POST /api/supplier-bills/b1/payments": {} }, FINANCE);
    renderApp("/supplier-bills");
    await userEvent.click(await screen.findByRole("button", { name: "Pay…" }));
    await userEvent.click(screen.getByRole("button", { name: "Pay — it cannot be undone" }));
    await waitFor(() => expect(posted(calls, "/api/supplier-bills/b1/payments")?.body).toEqual({ amount: 26780, method: "cash" }));
  });

  it("uploads a bill, reads it, and records it against the order it names", async () => {
    const calls = fakeServer({
      "POST /api/supplier-bills": { id: "d1", garage: "colombo", filename: "bill.png", content_type: "image/png", status: "uploaded", uploaded_at: "x" },
      "POST /api/bill-documents/d1/read": { document_id: "d1", status: "read", reading: { supplier_name: "Colombo Auto Parts Ltd",
        bill_number: "CAP-24151", bill_date: "2026-10-09", purchase_order_ref: "46861739", total: 26000,
        lines: [{ description: "BP-100 Front brake pads", quantity: 4, amount: 26000 }] } },
      "GET /api/purchase-orders": [{ id: "a3866e1b-0000", supplier: "Other", total: 1, status: "sent" },
        { id: "46861739-aaaa", supplier: "Colombo Auto Parts Ltd", total: 26000, status: "sent" }],
      "POST /api/supplier-bills/entered": { bill_number: "CAP-24151A" },
    }, FINANCE);
    renderApp("/supplier-bills/new");
    const file = new File([new Uint8Array([137, 80, 78, 71])], "bill.png", { type: "image/png" });
    await userEvent.upload(await screen.findByLabelText("Choose the bill"), file);
    await userEvent.click(await screen.findByRole("button", { name: "Read it" }));
    await waitFor(() => expect(screen.getByLabelText("Bill number")).toHaveValue("CAP-24151"));
    expect(screen.getByLabelText("Line 1: what")).toHaveValue("BP-100 Front brake pads");
    expect(await screen.findByText("The bill names this order.")).toBeInTheDocument();
    // the person corrects what was read before recording it
    await userEvent.clear(screen.getByLabelText("Bill number"));
    await userEvent.type(screen.getByLabelText("Bill number"), "CAP-24151A");
    await userEvent.click(screen.getByRole("button", { name: "Record the bill…" }));
    await userEvent.click(screen.getByRole("button", { name: "Record it" }));
    expect(await screen.findByText(/Recorded as bill CAP-24151A/)).toBeInTheDocument();
    expect(posted(calls, "/api/supplier-bills/entered")?.body).toMatchObject({ purchase_order_id: "46861739-aaaa",
      bill_number: "CAP-24151A", document_id: "d1", total: 26000 });
  });

  it("types a bill in by hand, shows when the lines do not add up, and shows a refusal verbatim", async () => {
    const calls = fakeServer({
      "GET /api/purchase-orders": [{ id: "347759b7-0000", supplier: "Lanka Auto Parts", total: 33600, status: "received" }],
      "POST /api/supplier-bills/entered": () => json({ detail: "bill LAP-20417 from this supplier is already recorded" }, 403),
    }, ["supplier_bill:list", "supplier_bill:enter", "purchase_order:list"]);
    renderApp("/supplier-bills/new");
    expect(await screen.findByRole("option", { name: /347759b7 · Lanka Auto Parts/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Record the bill…" })).toBeDisabled();           // no order chosen yet
    await userEvent.selectOptions(screen.getByLabelText("Against purchase order"), "347759b7-0000");
    expect(screen.queryByRole("button", { name: "Upload the bill" })).not.toBeInTheDocument();  // may not upload
    await userEvent.type(screen.getByLabelText("Bill number"), "LAP-20417");
    await userEvent.type(screen.getByLabelText("Dated"), "2026-10-12");
    await userEvent.type(screen.getByLabelText("Line 1: what"), "Rear wiper motor");
    await userEvent.type(screen.getByLabelText("Line 1: quantity"), "2");
    await userEvent.type(screen.getByLabelText("Line 1: amount (LKR)"), "33600");
    await userEvent.type(screen.getByLabelText("Total (LKR)"), "36000");
    expect(screen.getByText(/not the total of LKR 36,000.00/)).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Total (LKR)"));
    await userEvent.type(screen.getByLabelText("Total (LKR)"), "33600");
    expect(screen.queryByText(/not the total/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Record the bill…" }));
    await userEvent.click(screen.getByRole("button", { name: "Record it" }));
    expect(await screen.findByText("bill LAP-20417 from this supplier is already recorded")).toBeInTheDocument();
    expect(posted(calls, "/api/supplier-bills/entered")?.body).toEqual({ purchase_order_id: "347759b7-0000",
      bill_number: "LAP-20417", bill_date: "2026-10-12", total: 33600, document_id: null,
      lines: [{ description: "Rear wiper motor", quantity: 2, amount: 33600 }] });
  });
});
