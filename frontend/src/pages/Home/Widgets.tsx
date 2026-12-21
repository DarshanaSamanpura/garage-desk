// The home page's blocks. Each shows only when the seat holds the capability
// behind it, so every role gets the home its work implies — an advisor's
// arrivals and jobs, a storekeeper's part requests, finance's money — without
// naming a role anywhere (rule F4, checklist C2).

import type { ReactElement, ReactNode } from "react";
import { Link } from "react-router-dom";
import { AgentIcon } from "../../components/AgentIcon";
import { Refusal } from "../../components/Refusal";
import { useCan } from "../../lib/entitlements";
import { useGarageQuery, useGarageWhole } from "../../lib/garage";
import { useInbox } from "../../lib/inbox";
import { amount, clock, when } from "../../lib/money";
import { cn } from "../../lib/utils";
import type { GarageSummary, Job, PartRequest, StockItem } from "../../types/garage";
import { dueWords } from "../Inbox/words";
import { useAllInvoices, useUnpaidBills } from "../Money/hooks";
import { useMessages } from "../Messages/hooks";
import { useBookings, useJobs } from "../Workshop/hooks";
import { JOB_WORDS, today } from "../Workshop/words";

function Card({ title, link, children }: { title: string; link?: { to: string; label: string }; children: ReactNode }): ReactElement {
  return (
    <section aria-label={title} className="rounded-ds-lg border border-line bg-surface p-3">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        {link && <Link to={link.to} className="text-xs text-neutral hover:text-fg">{link.label}</Link>}
      </div>
      {children}
    </section>
  );
}

function Figure({ value, label, tone }: { value: string; label: string; tone?: "attention" | "bad" }): ReactElement {
  return (
    <p><span className={cn("font-mono text-2xl font-semibold tabular-nums", tone === "attention" && "text-accent", tone === "bad" && "text-negative")}>{value}</span>
      <span className="ml-2 text-sm text-muted">{label}</span></p>
  );
}

export function QuickActions(): ReactElement | null {
  const can = { checkIn: useCan("job:check_in"), pay: useCan("payment:take"), bill: useCan("supplier_bill:enter"), po: useCan("purchase_order:draft") };
  const actions = [
    can.checkIn && { to: "/customers", label: "Check in a vehicle" },
    can.pay && { to: "/invoices", label: "Take a payment" },
    can.po && { to: "/purchase-orders", label: "Draft a purchase order" },
    can.bill && { to: "/supplier-bills/new", label: "Enter a supplier bill" },
  ].filter((a): a is { to: string; label: string } => a !== false);
  if (actions.length === 0) return null;
  return (
    <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
      {actions.map((a) => (
        <Link key={a.to} to={a.to} className="rounded-ds border border-line-strong px-3 py-1.5 text-sm hover:border-accent">{a.label}</Link>
      ))}
    </nav>
  );
}

export function WaitingOnYou(): ReactElement | null {
  const allowed = useCan("inbox:list");
  return allowed ? <WaitingList /> : null;
}

function WaitingList(): ReactElement {
  const inbox = useInbox("open");
  const items = inbox.items;
  return (
    <Card title="Waiting on you" link={{ to: "/inbox", label: `Inbox · ${inbox.total ?? items.length}` }}>
      {inbox.query.error ? <Refusal error={inbox.query.error} /> : items.length === 0 ? <p className="text-sm text-muted">Nothing needs you.</p> : (
        <ul className="space-y-2 text-sm">
          {items.slice(0, 5).map((i) => {
            const due = dueWords(i.deadline);
            return (
              <li key={i.id}>
                <Link to={`/inbox/${i.id}`} className="block hover:text-neutral">
                  <span className="flex items-center gap-1 text-xs text-agent">{i.raised_by_seat ? <><AgentIcon /> {i.raised_by_seat} · AI</> : "Garage Desk"}</span>
                  <span className="block">{i.title}</span>
                  <span className={cn("text-xs", due.overdue ? "text-negative" : "text-muted")}>{due.text}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export function Arrivals(): ReactElement | null {
  const allowed = useCan("booking:list");
  const bookings = useBookings(today(), allowed);
  if (!allowed) return null;
  const list = bookings.data ?? [];
  return (
    <Card title="Arriving today" link={{ to: "/bookings", label: "All bookings" }}>
      {bookings.error ? <Refusal error={bookings.error} /> : list.length === 0 ? <p className="text-sm text-muted">No bookings today.</p> : (
        <ul className="space-y-1 text-sm">
          {list.slice(0, 6).map((b) => (
            <li key={b.id} className="flex justify-between gap-2">
              <Link to={`/vehicles/${b.vehicle_id}`} className="truncate hover:text-neutral">{b.complaint || "Booking"}</Link>
              <span className="shrink-0 font-mono text-xs text-muted">{clock(b.due_at)}{b.status === "checked_in" && " · in"}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function JobsByStage(): ReactElement | null {
  const allowed = useCan("job:list");
  const jobs = useJobs(allowed);
  if (!allowed) return null;
  const count = (s: Job["status"]): number => (jobs.data ?? []).filter((j) => j.status === s).length;
  return (
    <Card title="Jobs" link={{ to: "/jobs", label: "Job board" }}>
      {jobs.error ? <Refusal error={jobs.error} /> : (
        <div className="space-y-1">
          <Figure value={String(count("open"))} label={JOB_WORDS.open[0].toLowerCase()} tone={count("open") ? "attention" : undefined} />
          <Figure value={String(count("in_progress"))} label={JOB_WORDS.in_progress[0].toLowerCase()} />
          <Figure value={String(count("completed"))} label={JOB_WORDS.completed[0].toLowerCase()} />
        </div>
      )}
    </Card>
  );
}

export function CustomersReplied(): ReactElement | null {
  const allowed = useCan("customer_message:list");
  const messages = useMessages({}, allowed);
  if (!allowed) return null;
  const replies = (messages.data ?? []).filter((m) => m.direction === "in").slice(0, 4);
  return (
    <Card title="Customers replied" link={{ to: "/customer-messages", label: "Messages" }}>
      {messages.error ? <Refusal error={messages.error} /> : replies.length === 0 ? <p className="text-sm text-muted">No replies.</p> : (
        <ul className="space-y-1 text-sm">
          {replies.map((m) => <li key={m.id}>“{m.body}” <span className="font-mono text-xs text-muted">{when(m.created_at)}</span></li>)}
        </ul>
      )}
    </Card>
  );
}

export function Parts(): ReactElement | null {
  const requests = useCan("part_request:list");
  const stock = useCan("stock:read");
  const asked = useGarageWhole<PartRequest>(["part-requests", "requested"], requests ? "/api/part-requests" : null, { status: "requested" });
  const low = useGarageWhole<StockItem>(["stock", "", true], stock ? "/api/stock" : null, { low_only: "true" });
  if (!requests && !stock) return null;
  return (
    <Card title="Parts" link={{ to: requests ? "/part-requests" : "/stock", label: "Open" }}>
      <Refusal error={asked.error ?? low.error} />
      {requests && <Figure value={String(asked.data?.length ?? "…")} label="asked for, not yet reserved" tone={asked.data?.length ? "attention" : undefined} />}
      {stock && <Figure value={String(low.data?.length ?? "…")} label="at or below the reorder level" tone={low.data?.length ? "attention" : undefined} />}
    </Card>
  );
}

export function Money(): ReactElement | null {
  const invoices = useCan("invoice:list");
  const bills = useCan("supplier_bill:list");
  const overdue = useAllInvoices("overdue", invoices);
  const unpaid = useUnpaidBills(bills);
  if (!invoices && !bills) return null;
  const owed = (overdue.data ?? []).reduce((t, i) => t + i.owed, 0);
  const toPay = (unpaid.data ?? []).reduce((t, b) => t + b.outstanding, 0);
  return (
    <Card title="Money" link={{ to: invoices ? "/invoices" : "/supplier-bills", label: "Open" }}>
      <Refusal error={overdue.error ?? unpaid.error} />
      {invoices && <Figure value={amount(owed)} label={`overdue on ${overdue.data?.length ?? 0} invoices`} tone={owed ? "bad" : undefined} />}
      {bills && <Figure value={amount(toPay)} label={`to pay on ${unpaid.data?.length ?? 0} supplier bills`} />}
    </Card>
  );
}

export function ThisWeek(): ReactElement | null {
  const allowed = useCan("report:garage_summary");
  const summary = useGarageQuery<GarageSummary>(["summary", today()], allowed ? "/api/reports/garage-summary" : null);
  if (!allowed) return null;
  const s = summary.data;
  return (
    <Card title="This week" link={{ to: "/reports", label: "Reports" }}>
      {summary.error ? <Refusal error={summary.error} /> : !s ? <p className="text-sm text-muted">Loading…</p> : (
        <div className="space-y-1">
          <Figure value={amount(s.invoiced)} label={`invoiced on ${s.invoices_issued} invoices`} />
          <Figure value={String(s.jobs.completed)} label="jobs completed" />
          <Figure value={String(s.waiting_on_customer)} label="waiting on a customer's yes" tone={s.waiting_on_customer ? "attention" : undefined} />
        </div>
      )}
    </Card>
  );
}
