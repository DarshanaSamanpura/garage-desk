// Checklist C4 (docs/guides/FRONTEND-CONFORMANCE.md §4): jest-axe on every screen.
// The other garage test files check most screens alongside their behaviour; this
// sweep covers the rest, each rendered with representative data.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { axe } from "jest-axe";
import { fakeServer, renderApp, signIn } from "./server";

vi.mock("../../src/lib/sse", () => ({ streamChat: () => ({ cancel: vi.fn() }) }));

const EVERYTHING = ["authz_group:list", "authz_group:create", "authz_principal:list", "authz_principal:read",
  "org_agent:list", "org_agent:chat", "customer:list", "customer:read", "customer:create", "customer:update",
  "vehicle:read", "vehicle:create", "vehicle:update", "job:check_in", "booking:list", "booking:create",
  "part_request:list", "stock:reserve", "job:read", "purchase_order:list", "purchase_order:draft", "supplier:list",
  "supplier:create", "supplier_bill:list", "supplier_bill:list_documents", "supplier_bill:view_document",
  "supplier_bill:upload", "supplier_bill:read_document", "supplier_bill:record", "supplier_bill:enter", "payable:pay", "job:promise"];

const DATA = {
  "GET /api/admin/principals": [],
  "GET /api/admin/groups": [{ id: "g1", name: "Mechanics", description: "Works the job card.", members: 4, capabilities: ["job:read"], patterns: [] }],
  "GET /api/org/agents": [{ id: "a1", title: "Kumari's assistant", reports_to: "seat-1", agent_id: "x", fabric_name: "f",
    layer: "business", description: null, delegated: [], limits: {} }],
  "GET /api/customers": [{ id: "c1", garage: "colombo", name: "Nimal Perera", phone: "0771234567", created_at: "x" }],
  "GET /api/customers/c1": { id: "c1", garage: "colombo", name: "Nimal Perera", phone: "0771234567", created_at: "x",
    vehicles: [{ id: "v1", garage: "colombo", customer_id: "c1", registration: "CAB-4521", make: "Nissan", model: "X-Trail" }] },
  "GET /api/vehicles/v1": { id: "v1", garage: "colombo", customer_id: "c1", registration: "CAB-4521", make: "Nissan", model: "X-Trail",
    mileage_km: 84210, history: [{ id: "j1", status: "closed", complaint: "Service", opened_at: "2026-04-01T03:00:00Z", closed_at: null }] },
  "GET /api/bookings": [{ id: "b1", garage: "colombo", customer_id: "c1", vehicle_id: "v1", due_at: "2026-10-11T03:00:00Z",
    complaint: "40,000 km service", status: "booked" }],
  "GET /api/part-requests": [{ id: "r1", garage: "colombo", job_id: "j1", stock_item_id: "s1", quantity: 2, status: "requested",
    requested_by: "u", requested_at: "2026-10-11T04:00:00Z", part: "Front brake pads" }],
  "GET /api/purchase-orders": [{ id: "46861739-aaaa", garage: "colombo", supplier_id: "s", status: "draft", total: 26000,
    created_by: "a", created_at: "2026-10-11T11:30:00Z", sent_at: null, received_at: null, supplier: "Colombo Auto Parts Ltd" }],
  "GET /api/suppliers": [{ id: "s1", name: "Colombo Auto Parts Ltd", email: "orders@cap.example", terms: "30 days" }],
  "GET /api/supplier-bills": [{ id: "b1", garage: "colombo", supplier_id: "s", purchase_order_id: "po1", document_id: "d1",
    bill_number: "CAP-24151", bill_date: "2026-10-09", total: 26780, recorded_by: "a", recorded_at: "x",
    supplier: "Colombo Auto Parts Ltd", outstanding: 26780 }],
  "GET /api/bill-documents": [{ id: "d1", garage: "colombo", filename: "cap.png", content_type: "image/png", status: "uploaded",
    reading: null, read_at: null, uploaded_by: "u", uploaded_at: "2026-10-11T05:00:00Z" }],
  "GET /api/bill-documents/d1/file": () => new Response(new Uint8Array([137, 80, 78, 71]), { headers: { "Content-Type": "image/png" } }),
  "GET /api/me/company": { company: "Nissan", garages: [{ garage: "colombo", name: "Colombo" }, { garage: "jaffna", name: "Jaffna" }] },
};

const SCREENS: [string, string, RegExp][] = [
  ["Groups", "/admin/groups", /Mechanics/],
  ["People", "/admin/people", /No people or positions yet/],
  ["Talking to an agent", "/agents/a1/talk", /Talk to Kumari's assistant/],
  ["Customers", "/customers?q=Nimal", /Nimal Perera/],
  ["A customer", "/customers/c1", /CAB-4521/],
  ["A vehicle", "/vehicles/v1", /History/],
  ["Bookings", "/bookings", /40,000 km service/],
  ["Part requests", "/part-requests", /Front brake pads/],
  ["Purchase orders", "/purchase-orders", /Colombo Auto Parts Ltd/],
  ["Suppliers", "/suppliers", /30 days/],
  ["Supplier bills", "/supplier-bills", /CAP-24151/],
  ["Entering a bill", "/supplier-bills/new", /Optional: upload the supplier's bill/],
  ["A bill waiting to be recorded", "/supplier-bills/documents/d1", /Read it for me/],
  ["Verify email without a token", "/verify-email", /has no token/],
];

beforeEach(signIn);
afterEach(() => vi.restoreAllMocks());

describe("every remaining screen passes jest-axe", () => {
  it.each(SCREENS)("%s", async (_name, path, ready) => {
    fakeServer(DATA, EVERYTHING);
    const { container } = renderApp(path);
    await screen.findAllByText(ready);
    expect(await axe(container)).toHaveNoViolations();
  });
});
