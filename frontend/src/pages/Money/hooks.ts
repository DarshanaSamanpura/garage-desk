// Money: invoices and receivables, payments and corrections, cash-up, supplier
// bills and paying them. DERIVED FROM AGENT.md §5 (Invoicing & payments,
// Receivables, Cash-up, Supplier bills & payables). One hook per route.

import type { UseQueryResult } from "@tanstack/react-query";
import type { WholeList } from "../../lib/everyPage";
import { enc, useGarageList, useGarageQuery, useGarageWhole, useGarageWrite, type GarageList } from "../../lib/garage";
import type {
  BillDocument, BillReading, Cashup, CashupPreview, EnteredBill, Invoice, InvoiceDetail, SupplierBill, WaitingDocument,
} from "../../types/garage";

export type InvoiceView = "open" | "overdue" | "all";

export const useInvoices = (which: InvoiceView): GarageList<Invoice> =>
  useGarageList(["invoices", which], "/api/invoices", { which });
/** Every invoice in `which`, for a total. */
export const useAllInvoices = (which: InvoiceView, enabled = true): WholeList<Invoice> =>
  useGarageWhole(["invoices", which], enabled ? "/api/invoices" : null, { which });
export const useInvoice = (id: string): UseQueryResult<InvoiceDetail> =>
  useGarageQuery(["invoice", id], `/api/invoices/${enc(id)}`);
export const useCashups = (): GarageList<Cashup> => useGarageList(["cashups"], "/api/cashups");
/** `enabled` false: not yet — a company-wide seat has not chosen the garage. */
export const useCashupPreview = (day: string, garage: string, enabled = true): UseQueryResult<CashupPreview> =>
  useGarageQuery(["cashups", "preview", day, garage],
    day && enabled ? `/api/cashups/preview?day=${enc(day)}${garage ? `&garage=${enc(garage)}` : ""}` : null);
export const useSupplierBills = (unpaidOnly: boolean): GarageList<SupplierBill> =>
  useGarageList(["supplier-bills", unpaidOnly], "/api/supplier-bills", { unpaid_only: String(unpaidOnly) });
/** Every supplier bill still to pay, for a total. */
export const useUnpaidBills = (enabled = true): WholeList<SupplierBill> =>
  useGarageWhole(["supplier-bills", true], enabled ? "/api/supplier-bills" : null, { unpaid_only: "true" });

/** Every bill waiting to be recorded: a short queue, counted and found by id. */
export const useWaitingDocuments = (enabled = true): WholeList<WaitingDocument> =>
  useGarageWhole(["bill-documents"], enabled ? "/api/bill-documents" : null);

export const useIssueInvoice = (jobId: string) =>
  useGarageWrite<void, Invoice>(() => ({ path: `/api/jobs/${enc(jobId)}/invoice` }));
export const useTakePayment = (id: string) =>
  useGarageWrite<{ amount: number; method: string }>((body) => ({ path: `/api/invoices/${enc(id)}/payments`, body }));
export const useCreditNote = (id: string) =>
  useGarageWrite<{ amount: number; reason: string }>((body) => ({ path: `/api/invoices/${enc(id)}/credit-notes`, body }));
export const useRefund = (id: string) =>
  useGarageWrite<{ amount: number; method: string; reason: string }>((body) => ({ path: `/api/invoices/${enc(id)}/refunds`, body }));
export const useWriteOff = (id: string) =>
  useGarageWrite<string>((reason) => ({ path: `/api/invoices/${enc(id)}/write-off`, body: { reason } }));
export const useSetDue = (id: string) =>
  useGarageWrite<{ due_on: string; reason: string }>((body) => ({ path: `/api/invoices/${enc(id)}/due`, method: "PUT", body }));
export const useReminder = (id: string) => useGarageWrite<void>(() => ({ path: `/api/invoices/${enc(id)}/reminder` }));
export const useStatement = (customerId: string) =>
  useGarageWrite<void>(() => ({ path: `/api/customers/${enc(customerId)}/statement` }));

export const useCloseDay = () =>
  useGarageWrite<{ day: string; counted_cash: number | null; notes: Record<string, number> | null; reason: string | null; garage: string | null }, Cashup>(
    (body) => ({ path: "/api/cashups", body }));

export const useUploadBill = () =>
  useGarageWrite<{ filename: string; content_type: string; content_base64: string; garage: string | null }, BillDocument>(
    (body) => ({ path: "/api/supplier-bills", body }));
export const useReadBill = () =>
  useGarageWrite<string, BillReading>((documentId) => ({ path: `/api/bill-documents/${enc(documentId)}/read` }));
export const useEnterBill = () =>
  useGarageWrite<EnteredBill, SupplierBill>((body) => ({ path: "/api/supplier-bills/entered", body }));
export const usePaySupplier = (billId: string) =>
  useGarageWrite<{ amount: number; method: string }>((body) => ({ path: `/api/supplier-bills/${enc(billId)}/payments`, body }));

export const METHODS = [["cash", "Cash"], ["card", "Card"], ["bank", "Bank transfer"]] as const;
