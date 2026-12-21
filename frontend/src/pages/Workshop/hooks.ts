// The workshop: customers, vehicles, bookings, jobs and their estimates.
// DERIVED FROM AGENT.md §5 (Bookings & jobs, Estimates, Customers & vehicles).
// One hook per route; each write is the one service capability behind it.

import type { UseQueryResult } from "@tanstack/react-query";
import type { WholeList } from "../../lib/everyPage";
import { enc, useGarageList, useGarageQuery, useGarageWhole, useGarageWrite, type GarageList } from "../../lib/garage";
import type {
  Booking, Customer, CustomerDetail, Estimate, EstimateDetail, Job, JobDetail, LabourOperation, LabourRate,
  PartRequest, PartRequestStatus, StockItem, Vehicle,
  VehicleDetail,
} from "../../types/garage";

/** Customers by name, a page at a time; `q` narrows them by name, phone or plate. */
export const useCustomers = (q: string): GarageList<Customer> =>
  useGarageList(["customers", q.trim()], "/api/customers", { q: q.trim() }, true);
export const useCustomer = (id: string): UseQueryResult<CustomerDetail> =>
  useGarageQuery(["customer", id], `/api/customers/${enc(id)}`);
export const useVehicle = (id: string): UseQueryResult<VehicleDetail> =>
  useGarageQuery(["vehicle", id], `/api/vehicles/${enc(id)}`);
export const useBookings = (day: string, enabled = true): GarageList<Booking> =>
  useGarageList(["bookings", day], enabled ? "/api/bookings" : null, { day });
/** The whole board: it groups and counts every open job. */
export const useJobs = (enabled = true): WholeList<Job> =>
  useGarageWhole(["jobs"], enabled ? "/api/jobs" : null);
export const useJob = (id: string): UseQueryResult<JobDetail> =>
  useGarageQuery(["job", id], `/api/jobs/${enc(id)}`);
export const useEstimates = (jobId: string, enabled = true): UseQueryResult<Estimate[]> =>
  useGarageQuery(["estimates", jobId], enabled ? `/api/jobs/${enc(jobId)}/estimates` : null);
export const useEstimate = (id: string, enabled = true): UseQueryResult<EstimateDetail> =>
  useGarageQuery(["estimate", id], enabled ? `/api/estimates/${enc(id)}` : null);
/** One status at a time — the route lists a single status. */
export const useJobParts = (jobId: string, status: PartRequestStatus, enabled = true): WholeList<PartRequest> =>
  useGarageWhole(["part-requests", jobId, status], enabled ? "/api/part-requests" : null, { status, job_id: jobId });
/** Every part matching `q`, for a picker. */
export const useStockSearch = (q: string, enabled = true): WholeList<StockItem> =>
  useGarageWhole(["stock", q.trim()], enabled ? "/api/stock" : null, { q: q.trim() }, true);

export const useCreateCustomer = () => useGarageWrite<{ name: string; phone: string | null; email: string | null }, Customer>(
  (body) => ({ path: "/api/customers", body }));
export const useUpdateContact = (id: string) =>
  useGarageWrite<{ phone: string | null; email: string | null; address: string | null }>(
    (body) => ({ path: `/api/customers/${enc(id)}`, method: "PATCH", body }));
export const useAddVehicle = (customerId: string) =>
  useGarageWrite<{ registration: string; make: string; model: string }, Vehicle>(
    (body) => ({ path: `/api/customers/${enc(customerId)}/vehicles`, body }));
export const useServiceDue = (vehicleId: string) =>
  useGarageWrite<{ mileage_km: number | null; next_service_on: string | null; next_service_km: number | null }>(
    (body) => ({ path: `/api/vehicles/${enc(vehicleId)}/service`, method: "PATCH", body }));
export const useCreateBooking = () => useGarageWrite<{ vehicle_id: string; due_at: string; complaint: string }, Booking>(
  (body) => ({ path: "/api/bookings", body }));
export const useCheckIn = () =>
  useGarageWrite<{ vehicle_id: string; complaint: string; mileage_in_km: number | null; booking_id: string | null }, Job>(
    (body) => ({ path: "/api/jobs", body }));

export const useDraftNotes = (jobId: string) =>
  useGarageWrite<string>((notes) => ({ path: `/api/jobs/${enc(jobId)}/draft`, method: "PUT", body: { notes } }));
/** Set or change when the car was promised; the job is named per call, so check-in can promise the job it opened. */
export const usePromise = () =>
  useGarageWrite<{ jobId: string; promised_at: string }>(({ jobId, promised_at }) =>
    ({ path: `/api/jobs/${enc(jobId)}/promise`, method: "PUT", body: { promised_at } }));
export const useAssign = (jobId: string) =>
  useGarageWrite<string>((mechanic) => ({ path: `/api/jobs/${enc(jobId)}/mechanic`, method: "PUT", body: { mechanic } }));
export const useRecordWork = (jobId: string) =>
  useGarageWrite<{ description: string; kind: string; estimate_id: string | null }>(
    (body) => ({ path: `/api/jobs/${enc(jobId)}/work`, body }));
export const useJobStep = (jobId: string) =>
  useGarageWrite<"complete" | "close" | "clock-on" | "clock-off">((step) => ({ path: `/api/jobs/${enc(jobId)}/${step}` }));
export const useRequestParts = (jobId: string) =>
  useGarageWrite<{ stock_item_id: string; quantity: number }>((body) => ({ path: `/api/jobs/${enc(jobId)}/parts`, body }));

/** The standard labour list, by code, a page at a time; `q` narrows it by code or name. */
export const useLabour = (q: string, includeRetired = false): GarageList<LabourOperation> =>
  useGarageList(["labour", q.trim(), includeRetired], "/api/labour",
    { q: q.trim(), include_retired: includeRetired ? "true" : "" }, true);
/** Every operation still in use, for a picker. */
export const useLabourChoices = (enabled = true): WholeList<LabourOperation> =>
  useGarageWhole(["labour", "choices"], enabled ? "/api/labour" : null);
/** The garages' hourly rates the seat may see. */
export const useLabourRates = (enabled = true): WholeList<LabourRate> =>
  useGarageWhole(["labour-rates"], enabled ? "/api/labour-rates" : null);
export const useSaveOperation = () =>
  useGarageWrite<{ code: string; name: string; hours: number; retired: boolean }, LabourOperation>(
    ({ code, ...body }) => ({ path: `/api/labour/${enc(code)}`, method: "PUT", body }));
export const useSetRate = () =>
  useGarageWrite<{ garage: string; rate: number }>(({ garage, rate }) =>
    ({ path: `/api/labour-rates/${enc(garage)}`, method: "PUT", body: { rate } }));
export const usePlanLabour = (jobId: string) =>
  useGarageWrite<string[]>((codes) => ({ path: `/api/jobs/${enc(jobId)}/planned-labour`, method: "PUT", body: { codes } }));

/** `amount` is parts and other; `labour` codes are priced at the garage's rate (Decision 97).
 * `fillId` reports the Screen Assistant's fill the save came from, if any (Decision 107). */
export const useCreateEstimate = (jobId: string) =>
  useGarageWrite<{ description: string; amount: number; labour: string[]; fillId?: string | null }>(
    ({ fillId, ...body }) => ({ path: `/api/jobs/${enc(jobId)}/estimates`, body: { ...body, fill_id: fillId ?? null } }));
export const useReportFinding = (jobId: string) =>
  useGarageWrite<string, Estimate>((description) => ({ path: `/api/jobs/${enc(jobId)}/findings`, body: { description } }));
export const usePrice = (estimateId: string) =>
  useGarageWrite<{ amount: number; labour: string[]; fillId?: string | null }>(
    ({ fillId, ...body }) => ({ path: `/api/estimates/${enc(estimateId)}/price`, method: "PUT",
      body: { ...body, fill_id: fillId ?? null } }));
export const useDiscount = (estimateId: string) =>
  useGarageWrite<{ percent: number; large: boolean }>(({ percent, large }) => ({
    path: `/api/estimates/${enc(estimateId)}/${large ? "large-discount" : "discount"}`, method: "PUT", body: { percent } }));
export const useCustomerDecision = (estimateId: string) =>
  useGarageWrite<boolean>((approved) => ({ path: `/api/estimates/${enc(estimateId)}/decision`, body: { approved, source: "advisor" } }));
export const useAttachPhoto = (estimateId: string) =>
  useGarageWrite<{ content_type: string; content_base64: string }>(
    (body) => ({ path: `/api/estimates/${enc(estimateId)}/photos`, body }));
