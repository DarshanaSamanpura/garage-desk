// Parts: stock, part requests, purchase orders and suppliers.
// DERIVED FROM AGENT.md §5 (Parts & stock). One hook per route.

import type { UseQueryResult } from "@tanstack/react-query";
import type { WholeList } from "../../lib/everyPage";
import { enc, useGarageList, useGarageQuery, useGarageWhole, useGarageWrite, type GarageList } from "../../lib/garage";
import type {
  PartRequest, PartRequestStatus, PurchaseOrder, PurchaseOrderDetail, PurchaseOrderStatus, StockItem, Supplier,
} from "../../types/garage";

export const useStock = (q: string, lowOnly: boolean): GarageList<StockItem> =>
  useGarageList(["stock", q.trim(), lowOnly], "/api/stock", { q: q.trim(), low_only: String(lowOnly) }, true);
export const usePartRequests = (status: PartRequestStatus): GarageList<PartRequest> =>
  useGarageList(["part-requests", status], "/api/part-requests", { status });
export const usePurchaseOrders = (status: PurchaseOrderStatus | null): GarageList<PurchaseOrder> =>
  useGarageList(["purchase-orders", status], "/api/purchase-orders", { status });
/** Every order in `status`, for a picker. */
export const usePurchaseOrderChoices = (status: PurchaseOrderStatus): WholeList<PurchaseOrder> =>
  useGarageWhole(["purchase-orders", status], "/api/purchase-orders", { status });
export const usePurchaseOrder = (id: string): UseQueryResult<PurchaseOrderDetail> =>
  useGarageQuery(["purchase-order", id], `/api/purchase-orders/${enc(id)}`);
export const useSuppliers = (): GarageList<Supplier> => useGarageList(["suppliers"], "/api/suppliers");
/** Every supplier, for a picker. */
export const useSupplierChoices = (enabled = true): WholeList<Supplier> =>
  useGarageWhole(["suppliers"], enabled ? "/api/suppliers" : null);

export const useAddStockItem = () =>
  useGarageWrite<{ part_no: string; name: string; cost_price: number; sell_price: number }>((body) => ({ path: "/api/stock", body }));
export const useReorderLevel = (id: string) =>
  useGarageWrite<{ reorder_level: number; preferred_supplier_id: string | null }>(
    (body) => ({ path: `/api/stock/${enc(id)}/reorder`, method: "PUT", body }));
export const useReserve = () => useGarageWrite<string>((id) => ({ path: `/api/part-requests/${enc(id)}/reserve` }));
export const useDraftPo = () =>
  useGarageWrite<{ supplier_id: string; lines: { stock_item_id: string; quantity: number }[] }, PurchaseOrder>(
    (body) => ({ path: "/api/purchase-orders", body }));
export const usePoStep = (id: string) =>
  useGarageWrite<"send" | "receive">((step) => ({ path: `/api/purchase-orders/${enc(id)}/${step}` }));
export const useAddSupplier = () =>
  useGarageWrite<{ name: string; email: string | null; terms: string }>((body) => ({ path: "/api/suppliers", body }));
