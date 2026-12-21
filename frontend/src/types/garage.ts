// Shapes of Garage Desk's own records — what the garage's routes return.
//
// DERIVED FROM AGENT.md §5 — mirrors the service column lists in
// backend/agent/services/{workshop,parts,accounts,payables,messaging}/. A field a
// column restriction hides is absent, so every hideable field is optional.
// Money is LKR as a number; timestamps are ISO 8601 strings.

export interface Customer {
  id: string;
  garage: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  created_at: string;
}

export interface Vehicle {
  id: string;
  garage: string;
  customer_id: string;
  registration: string;
  make: string;
  model: string;
  year?: number | null;
  mileage_km?: number | null;
  next_service_on?: string | null;
  next_service_km?: number | null;
}

/** `GET /api/customers/{id}`. */
export interface CustomerDetail extends Customer {
  vehicles: Vehicle[];
}

export type JobStatus = "open" | "in_progress" | "completed" | "closed";

/** `GET /api/vehicles/{id}` — with its jobs, newest first. */
export interface VehicleDetail extends Vehicle {
  history: { id: string; status: JobStatus; complaint: string; opened_at: string; closed_at: string | null }[];
}

export interface Booking {
  id: string;
  garage: string;
  customer_id: string;
  vehicle_id: string;
  due_at: string;
  complaint: string;
  status: "booked" | "checked_in" | "cancelled";
}

export interface Job {
  id: string;
  garage: string;
  booking_id: string | null;
  customer_id: string;
  vehicle_id: string;
  complaint: string;
  notes: string | null;
  status: JobStatus;
  /** The mechanic's name. */
  assigned_to: string | null;
  mileage_in_km: number | null;
  opened_at: string;
  completed_at: string | null;
  closed_at: string | null;
  registration: string;
  vehicle: string;
  customer_name?: string | null;
  /** Whoever checked the car in — the job's advisor (Decision 82). */
  advisor_id: string | null;
  /** The advisor's email; null for jobs from before the advisor was recorded. */
  advisor: string | null;
  /** When the customer was told the car would be ready. */
  promised_at: string | null;
}

export interface JobLine {
  id: string;
  estimate_id: string | null;
  kind: "labour" | "part" | "note";
  description: string;
  quantity: number | null;
  recorded_by: string;
  recorded_at: string;
}

/** `GET /api/jobs/{id}`. */
export interface JobDetail extends Job {
  lines: JobLine[];
  clocked_minutes: number;
  /** The operations from the standard labour list the job is expected to need (Decision 97). */
  planned_labour?: PlannedLabour[];
}

/** One operation on the company's standard labour list (`GET /api/labour`). */
export interface LabourOperation {
  id: string;
  code: string;
  name: string;
  /** Standard hours. */
  hours: number;
  retired: boolean;
  updated_at: string;
}

/** A garage's hourly labour rate (`GET /api/labour-rates`); null until it is set. */
export interface LabourRate {
  garage: string;
  name: string;
  rate: number | null;
  set_at: string | null;
}

/** An operation planned on a job card, by a person or by Intake. */
export interface PlannedLabour {
  code: string;
  name: string;
  hours: number;
  retired: boolean;
  by_agent: boolean;
  planned_at: string;
}

/** A labour line on an estimate, as it was priced. Rate and amount are hidden from workshop roles. */
export interface EstimateLabour {
  code: string;
  name: string;
  hours: number;
  rate?: number;
  amount?: number;
}

export type EstimateStatus = "draft" | "awaiting_customer" | "approved" | "declined";

export interface Estimate {
  id: string;
  garage: string;
  job_id: string;
  kind: "initial" | "supplementary";
  description: string;
  /** Hidden from the workshop roles. */
  amount?: number | null;
  discount_pct?: number | null;
  status: EstimateStatus;
  approval_source: string | null;
  decided_at: string | null;
  raised_by: string | null;
  created_at: string;
  /** Labour from the standard list, as priced; the rest of the amount is parts and other. */
  labour?: EstimateLabour[];
}

/** `GET /api/estimates/{id}`. */
export interface EstimateDetail extends Estimate {
  customer_id: string | null;
  registration: string | null;
  photo_ids: string[];
}

export interface StockItem {
  id: string;
  garage: string;
  part_no: string;
  name: string;
  category: string | null;
  on_hand: number;
  reserved: number;
  reorder_level: number;
  cost_price?: number | null;
  sell_price?: number | null;
  preferred_supplier_id: string | null;
}

export type PartRequestStatus = "requested" | "reserved" | "on_order" | "issued" | "cancelled";

export interface PartRequest {
  id: string;
  garage: string;
  job_id: string;
  stock_item_id: string;
  quantity: number;
  status: PartRequestStatus;
  requested_by: string;
  requested_at: string;
  part: string | null;
}

export interface Supplier {
  id: string;
  name: string;
  email: string | null;
  /** Hidden from some roles. */
  terms?: string | null;
}

export type PurchaseOrderStatus = "draft" | "sent" | "received" | "cancelled";

export interface PurchaseOrder {
  id: string;
  garage: string;
  supplier_id: string;
  status: PurchaseOrderStatus;
  total?: number | null;
  created_by: string;
  created_at: string;
  sent_at: string | null;
  received_at: string | null;
  supplier: string | null;
}

/** `GET /api/purchase-orders/{id}`. */
export interface PurchaseOrderDetail extends PurchaseOrder {
  lines: { stock_item_id: string; part_request_id: string | null; quantity: number; cost_price?: number | null;
    part_no: string; name: string }[];
}

export interface Invoice {
  id: string;
  garage: string;
  number: string;
  job_id: string;
  customer_id: string;
  total: number;
  issued_by: string;
  issued_at: string;
  due_on: string | null;
  /** What is still owed after payments, credit notes, refunds and write-offs. */
  owed: number;
}

export type EntryKind = "payment" | "credit_note" | "refund" | "write_off";

/** `GET /api/invoices/{id}`. */
export interface InvoiceDetail extends Invoice {
  lines: { description: string; amount: number }[];
  entries: { id: string; kind: EntryKind; amount: number; method: string | null; reason: string | null; recorded_at: string }[];
  /** Each change of the due date, oldest first (`invoice:set_due`, Decision 92). */
  due_changes: { from_on: string; to_on: string; reason: string; changed_by: string; changed_at: string }[];
}

/** `GET /api/cashups/preview` — a day's takings so far, before the count (Decision 87). */
export interface CashupPreview {
  garage: string;
  day: string;
  closed: boolean;
  cash_in: number;
  card_in: number;
  bank_in: number;
  cash_out: number;
  expected_cash: number;
}

export interface Cashup {
  id: string;
  garage: string;
  day: string;
  cash_in: number;
  card_in: number;
  bank_in: number;
  cash_out: number;
  counted_cash: number;
  difference: number;
  /** Notes and coins counted, by rupee value. */
  denominations: Record<string, number> | null;
  difference_reason: string | null;
  closed_by: string;
  closed_at: string;
}

export interface SupplierBill {
  id: string;
  garage: string;
  supplier_id: string;
  purchase_order_id: string;
  /** The uploaded bill it came from; none for a bill typed in by hand. */
  document_id: string | null;
  bill_number: string;
  bill_date: string | null;
  total: number;
  recorded_by: string;
  recorded_at: string;
  supplier: string | null;
  outstanding: number;
}

/** `POST /api/supplier-bills` (201) — the stored document. */
export interface BillDocument {
  id: string;
  garage: string;
  filename: string;
  content_type: string;
  status: string;
  uploaded_at: string;
}

/** `POST /api/supplier-bills/entered` — a bill's figures as a person entered or confirmed them (Decision 85). */
export interface EnteredBill {
  purchase_order_id: string;
  bill_number: string;
  bill_date: string | null;
  total: number;
  lines: { description: string; quantity: number | null; amount: number }[];
  document_id: string | null;
}

/** `POST /api/bill-documents/{id}/read` — what the vision model read; checked when recorded. */
export interface BillReading {
  document_id: string;
  status: string;
  reading: {
    supplier_name: string;
    bill_number: string;
    bill_date: string | null;
    purchase_order_ref: string | null;
    total: number | null;
    lines: { description: string; quantity: number | null; amount: number | null }[];
  };
}

export interface CustomerMessage {
  id: string;
  garage: string;
  customer_id: string;
  channel: "sms" | "email";
  direction: "out" | "in";
  kind: string;
  job_id: string | null;
  estimate_id: string | null;
  address?: string | null;
  subject: string | null;
  body: string;
  status: string;
  actor_id: string | null;
  created_at: string;
}

/** `GET /api/reports/garage-summary` — one week, Monday to Sunday. */
export interface GarageSummary {
  week: string;
  jobs: { opened: number; completed: number; closed: number; open_now: number };
  invoiced: number;
  hours_clocked: number;
  invoiced_per_clocked_hour: number | null;
  invoices_issued: number;
  /** Payments taken, by method. */
  collected: Record<string, number>;
  waiting_on_parts: number;
  waiting_on_customer: number;
  overdue_invoices: number;
  overdue_amount: number;
}

/** `GET /api/bill-documents` item — an uploaded bill not yet recorded. */
export interface WaitingDocument {
  id: string;
  garage: string;
  filename: string;
  content_type: string;
  status: "uploaded" | "read";
  /** What the vision model read, once read; null before. */
  reading: BillReading["reading"] | null;
  read_at: string | null;
  uploaded_by: string;
  uploaded_at: string;
}

/** `GET /api/me/company`. */
export interface Company {
  company: string | null;
  garages: { garage: string; name: string }[];
}
