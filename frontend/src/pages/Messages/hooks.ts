// Messages to and from customers. DERIVED FROM AGENT.md §5 (Customer messages)
// and §11 (SMTP for email; SMS is a stub whose replies a tester enters).

import { enc, useGarageList, useGarageWrite, type GarageList } from "../../lib/garage";
import type { CustomerMessage } from "../../types/garage";

/** Messages, newest first, a page at a time — all, or for one job or customer. */
export const useMessages = (filter: { jobId?: string; customerId?: string } = {}, enabled = true): GarageList<CustomerMessage> =>
  useGarageList(["messages", filter.jobId ?? null, filter.customerId ?? null], enabled ? "/api/messages" : null,
    filter.jobId ? { job_id: filter.jobId } : { customer_id: filter.customerId });

export const useSendSms = (customerId: string) =>
  useGarageWrite<{ body: string; job_id: string | null }>((body) => ({ path: `/api/customers/${enc(customerId)}/sms`, body }));
export const useSendEmail = (customerId: string) =>
  useGarageWrite<{ subject: string; body: string; job_id: string | null }>(
    (body) => ({ path: `/api/customers/${enc(customerId)}/email`, body }));
export const useNotifyReady = (jobId: string) => useGarageWrite<void>(() => ({ path: `/api/jobs/${enc(jobId)}/notify-ready` }));
/** The SMS stub's way in: a tester enters what the customer replied. */
export const useCustomerReplied = () =>
  useGarageWrite<{ phone: string; body: string }>((body) => ({ path: "/api/sms/inbound", body }));
export const useClassify = () =>
  useGarageWrite<string, { message_id: string; verdict: "yes" | "no" | "unclear" }>(
    (id) => ({ path: `/api/messages/${enc(id)}/classify` }));
