import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { fakeServer, json, renderApp, signIn, type Call } from "./server";
import type { PurchaseOrderDetail, StockItem } from "../../src/types/garage";

vi.mock("../../src/lib/sse", () => ({ streamChat: () => ({ cancel: vi.fn() }) }));

const PADS: StockItem = { id: "s1", garage: "colombo", part_no: "BP-100", name: "Front brake pads", category: null,
  on_hand: 6, reserved: 3, reorder_level: 4, cost_price: 6500, sell_price: 9800, preferred_supplier_id: null };
const PO: PurchaseOrderDetail = { id: "46861739-aaaa", garage: "colombo", supplier_id: "sup1", status: "draft", total: 26000,
  created_by: "a-parts", created_at: "2026-10-11T11:30:00Z", sent_at: null, received_at: null, supplier: "Colombo Auto Parts Ltd",
  lines: [{ stock_item_id: "s1", part_request_id: null, quantity: 4, cost_price: 6500, part_no: "BP-100", name: "Front brake pads" }] };
const STORE = ["stock:read", "stock:create", "stock:update", "stock:reserve", "part_request:list", "purchase_order:list",
  "purchase_order:read", "purchase_order:draft", "purchase_order:send", "purchase_order:receive", "supplier:list",
  "supplier:create", "job:read"];
const posted = (calls: Call[], path: string) => calls.find((c) => c.method !== "GET" && c.path === path);

beforeEach(signIn);
afterEach(() => vi.restoreAllMocks());

describe("parts", () => {
  it("shows free stock, flags what is at its reorder level, and sets a reorder level", async () => {
    const calls = fakeServer({ "GET /api/stock": [PADS], "GET /api/suppliers": [{ id: "sup1", name: "Colombo Auto Parts Ltd", email: "o@x" }],
      "PUT /api/stock/s1/reorder": PADS }, STORE);
    const { container } = renderApp("/stock");
    const row = (await screen.findByText("BP-100")).closest("tr")!;
    const free = within(row).getAllByRole("cell")[3];
    expect(free).toHaveTextContent("3");
    expect(free).toHaveClass("text-accent");
    expect(within(row).getByText("6,500.00 / 9,800.00")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(within(row).getByRole("button", { name: "Reorder level for BP-100" }));
    await userEvent.selectOptions(await screen.findByLabelText("Usual supplier"), "sup1");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(posted(calls, "/api/stock/s1/reorder")?.body).toEqual({ reorder_level: 4, preferred_supplier_id: "sup1" }));
  });

  it("hides the price column where prices are hidden from the seat", async () => {
    fakeServer({ "GET /api/stock": [{ ...PADS, cost_price: undefined, sell_price: undefined }] }, ["stock:read"]);
    renderApp("/stock");
    await screen.findByText("BP-100");
    expect(screen.queryByText("Cost / sell")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Reorder level/ })).not.toBeInTheDocument();
  });

  it("reserves a requested part and shows a refusal verbatim", async () => {
    fakeServer({ "GET /api/part-requests": [{ id: "r1", garage: "colombo", job_id: "j1", stock_item_id: "s1", quantity: 2,
      status: "requested", requested_by: "u", requested_at: "2026-10-11T04:00:00Z", part: "Front brake pads" }],
      "POST /api/part-requests/r1/reserve": () => json({ detail: "only 1 free — order the rest" }, 409) }, STORE);
    renderApp("/part-requests");
    await userEvent.click(await screen.findByRole("button", { name: "Reserve from stock" }));
    expect(await screen.findByText("only 1 free — order the rest")).toBeInTheDocument();
  });

  it("orders a requested part for its job, linked so receiving reserves it", async () => {
    const calls = fakeServer({ "GET /api/part-requests": [{ id: "r1", garage: "colombo", job_id: "j1", stock_item_id: "s1", quantity: 2,
      status: "requested", requested_by: "u", requested_at: "2026-10-11T04:00:00Z", part: "Front brake pads" }],
      "GET /api/suppliers": [{ id: "sup1", name: "Colombo Auto Parts Ltd", email: "o@x" }], "GET /api/stock": [PADS],
      "POST /api/purchase-orders": PO, "GET /api/purchase-orders/46861739-aaaa": PO }, STORE);
    const { container } = renderApp("/part-requests");
    await userEvent.click(await screen.findByRole("button", { name: "Order it…" }));
    const lines = within(await screen.findByRole("list", { name: "Lines" }));
    expect(lines.getByText("× 2")).toBeInTheDocument();
    expect(lines.queryByLabelText(/Quantity of/)).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.type(screen.getByLabelText("Add a part"), "BP");
    await userEvent.click(await screen.findByRole("button", { name: /BP-100 Front brake pads/ }));
    expect(await lines.findByLabelText("Quantity of BP-100 Front brake pads")).toHaveValue(1);  // the shelf line, before saving
    await userEvent.click(screen.getByRole("button", { name: "Save the draft" }));
    await waitFor(() => expect(posted(calls, "/api/purchase-orders")?.body).toEqual({ supplier_id: "sup1", lines: [
      { stock_item_id: "s1", quantity: 2, part_request_id: "r1" }, { stock_item_id: "s1", quantity: 1 }] }));
  });

  it("offers no order button to a seat that cannot draft orders", async () => {
    fakeServer({ "GET /api/part-requests": [{ id: "r1", garage: "colombo", job_id: "j1", stock_item_id: "s1", quantity: 2,
      status: "requested", requested_by: "u", requested_at: "2026-10-11T04:00:00Z", part: "Front brake pads" }] },
    ["part_request:list", "stock:reserve"]);
    renderApp("/part-requests");
    await screen.findByRole("button", { name: "Reserve from stock" });
    expect(screen.queryByRole("button", { name: "Order it…" })).not.toBeInTheDocument();
  });

  it("drafts an order from a supplier and stock lines", async () => {
    const calls = fakeServer({ "GET /api/purchase-orders": [], "GET /api/suppliers": [{ id: "sup1", name: "Colombo Auto Parts Ltd", email: "o@x" }],
      "GET /api/stock": [PADS], "POST /api/purchase-orders": PO, "GET /api/purchase-orders/46861739-aaaa": PO }, STORE);
    renderApp("/purchase-orders");
    await userEvent.click(await screen.findByRole("button", { name: "Draft an order" }));
    await userEvent.type(screen.getByLabelText("Add a part"), "BP");
    await userEvent.click(await screen.findByRole("button", { name: /BP-100 Front brake pads/ }));
    const qty = await screen.findByLabelText("Quantity of BP-100 Front brake pads");
    await userEvent.clear(qty);
    await userEvent.type(qty, "4");
    await userEvent.click(screen.getByRole("button", { name: "Save the draft" }));
    expect(await screen.findByText("LKR 26,000.00")).toBeInTheDocument();
    expect(posted(calls, "/api/purchase-orders")?.body).toEqual({ supplier_id: "sup1", lines: [{ stock_item_id: "s1", quantity: 4 }] });
  });

  it("sends a draft only after saying it emails the supplier", async () => {
    const calls = fakeServer({ "GET /api/purchase-orders/46861739-aaaa": PO,
      "POST /api/purchase-orders/46861739-aaaa/send": { ...PO, status: "sent" } }, STORE);
    const { container } = renderApp("/purchase-orders/46861739-aaaa");
    await userEvent.click(await screen.findByRole("button", { name: "Send to the supplier…" }));
    expect(screen.getByText(/emails the order to Colombo Auto Parts Ltd now/)).toBeInTheDocument();
    expect(posted(calls, "/api/purchase-orders/46861739-aaaa/send")).toBeUndefined();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(screen.getByRole("button", { name: "Email it to the supplier" }));
    await waitFor(() => expect(posted(calls, "/api/purchase-orders/46861739-aaaa/send")).toBeDefined());
  });

  it("marks a supplier with no email and adds one", async () => {
    const calls = fakeServer({ "GET /api/suppliers": [{ id: "sup2", name: "Jaffna Motors", email: null }],
      "POST /api/suppliers": { id: "sup3" } }, STORE);
    renderApp("/suppliers");
    expect(await screen.findByText("none — orders cannot be sent")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add a supplier" }));
    await userEvent.type(screen.getByLabelText("Name"), "Kandy Spares");
    await userEvent.click(screen.getByRole("button", { name: "Add it" }));
    await waitFor(() => expect(posted(calls, "/api/suppliers")?.body).toEqual({ name: "Kandy Spares", email: null, terms: "" }));
  });
});
