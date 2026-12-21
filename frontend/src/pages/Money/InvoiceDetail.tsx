import { useState, type ReactElement } from "react";
import { Link, useParams } from "react-router-dom";
import {
  METHODS, useCreditNote, useInvoice, useRefund, useReminder, useSetDue, useStatement, useTakePayment, useWriteOff,
} from "./hooks";
import { CaseRef } from "../../components/CaseRef";
import { FormDialog } from "../../components/FormDialog";
import { Empty, PageHeader, Section } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { StatusChip } from "../../components/StatusChip";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";
import { apiBlob, saveBlob } from "../../lib/files";
import { numberOrNull } from "../../lib/forms";
import { amount, day, lkr, when } from "../../lib/money";
import { useAuth } from "../../store/auth";
import type { EntryKind, InvoiceDetail as Invoice } from "../../types/garage";

const ENTRY_WORDS: Record<EntryKind, string> = { payment: "Payment", credit_note: "Credit note", refund: "Refund", write_off: "Written off" };
// how each correction moves the balance, under Paid
const CORRECTIONS: [EntryKind, string][] = [["credit_note", "Credit notes"], ["write_off", "Written off"], ["refund", "Refunded"]];
type Open = "pay" | "credit" | "refund" | "writeoff" | "due" | "reminder" | "statement" | null;

/**
 * One invoice (the reviewed design): stamped and read-only, totals in full,
 * and every payment and correction under it. Corrections that cannot be undone
 * say so on their button; a reminder or statement says it emails the customer.
 * The due date is the one thing that can change, with a reason, kept under it.
 */
export default function InvoiceDetail(): ReactElement {
  const { invoiceId = "" } = useParams();
  const invoice = useInvoice(invoiceId);
  if (invoice.isPending) return <div className="p-4"><Spinner label="Loading the invoice" /></div>;
  if (invoice.error) return <Refusal error={invoice.error} className="m-4" />;
  return <View invoice={invoice.data} />;
}

function View({ invoice: i }: { invoice: Invoice }): ReactElement {
  const can = { pay: useCan("payment:take"), credit: useCan("credit_note:issue"), refund: useCan("refund:issue"),
    writeoff: useCan("debt:write_off"), due: useCan("invoice:set_due"), reminder: useCan("invoice:send_reminder"), statement: useCan("customer:send_statement"),
    pdf: useCan("document:render_pdf"), cases: useCan("org_process:read_case") };
  const pay = useTakePayment(i.id);
  const credit = useCreditNote(i.id);
  const refund = useRefund(i.id);
  const writeoff = useWriteOff(i.id);
  const due = useSetDue(i.id);
  const reminder = useReminder(i.id);
  const statement = useStatement(i.customer_id);
  const token = useAuth((s) => s.token);
  const [open, setOpen] = useState<Open>(null);
  const [pdfError, setPdfError] = useState<unknown>(null);
  const close = (): void => setOpen(null);
  const paid = i.entries.filter((e) => e.kind === "payment").reduce((t, e) => t + e.amount, 0);
  const owing = i.owed > 0;
  const overpaid = i.owed < 0;
  // a paid invoice can still be credited (then the overpayment refunded); credit notes
  // and write-offs already taken are what cannot be credited again
  const creditable = i.total - i.entries.filter((e) => e.kind === "credit_note" || e.kind === "write_off")
    .reduce((t, e) => t + e.amount, 0);

  async function downloadPdf(): Promise<void> {
    setPdfError(null);
    try {
      saveBlob(await apiBlob(`/api/documents/invoice/${encodeURIComponent(i.id)}`, token), `invoice-${i.number}.pdf`);
    } catch (err) {
      setPdfError(err);
    }
  }

  return (
    <div>
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-2"><Link to="/invoices" className="text-muted hover:text-fg">Invoices</Link> /
          <span className="font-mono">{i.number}</span><StatusChip tone={owing || overpaid ? "attention" : "good"}>
            {owing ? `${amount(i.owed)} owed` : overpaid ? `${amount(-i.owed)} to refund` : "Settled"}</StatusChip></span>}
        intro={<>Issued {when(i.issued_at)} · due {day(i.due_on)} · <Link to={`/jobs/${i.job_id}`} className="text-neutral hover:text-fg">the job</Link></>}
        action={<div className="flex flex-wrap gap-2">
          {can.pay && owing && <Button size="sm" onClick={() => { pay.reset(); setOpen("pay"); }}>Take a payment</Button>}
          {can.due && owing && <Button size="sm" variant="outline" onClick={() => { due.reset(); setOpen("due"); }}>Change due date…</Button>}
          {can.pdf && <Button size="sm" variant="outline" onClick={() => void downloadPdf()}>PDF</Button>}
        </div>} />
      <Refusal error={pdfError} className="mx-4 mt-2" />
      <Section title="Lines" count={i.lines.length}>
        <table className="w-full text-sm">
          <tbody>
            {i.lines.map((l, n) => (
              <tr key={n} className="border-b border-line"><td className="py-1.5 pr-3">{l.description}</td>
                <td className="py-1.5 text-right font-mono tabular-nums">{amount(l.amount)}</td></tr>
            ))}
          </tbody>
          <tfoot className="font-mono tabular-nums">
            <tr><th scope="row" className="py-1 text-left font-sans">Total</th><td className="py-1 text-right">{lkr(i.total)}</td></tr>
            <tr><th scope="row" className="py-1 text-left font-sans text-muted">Paid</th><td className="py-1 text-right">{amount(paid)}</td></tr>
            {CORRECTIONS.map(([kind, label]) => {
              const sum = i.entries.filter((e) => e.kind === kind).reduce((t, e) => t + e.amount, 0);
              return sum > 0 && <tr key={kind}><th scope="row" className="py-1 text-left font-sans text-muted">{label}</th>
                <td className="py-1 text-right">{kind === "refund" ? "+" : "−"}{amount(sum)}</td></tr>;
            })}
            <tr className="font-semibold"><th scope="row" className="py-1 text-left font-sans">Balance</th><td className="py-1 text-right">{lkr(i.owed)}</td></tr>
          </tfoot>
        </table>
      </Section>
      <Section title="Payments and corrections" count={i.entries.length}
        action={<div className="flex flex-wrap gap-2">
          {can.credit && creditable > 0 && <Button size="sm" variant="outline" onClick={() => { credit.reset(); setOpen("credit"); }}>Credit note…</Button>}
          {can.refund && overpaid && <Button size="sm" variant="outline" onClick={() => { refund.reset(); setOpen("refund"); }}>Refund…</Button>}
          {can.writeoff && owing && <Button size="sm" variant="outline" onClick={() => { writeoff.reset(); setOpen("writeoff"); }}>Write off…</Button>}
        </div>}>
        {i.entries.length === 0 ? <Empty>Nothing yet.</Empty> : (
          <ul className="divide-y divide-line text-sm">
            {i.entries.map((e) => (
              <li key={e.id} className="flex flex-wrap justify-between gap-2 py-1.5">
                <span>{ENTRY_WORDS[e.kind]}{e.method && ` · ${e.method}`}{e.reason && <span className="text-muted"> — {e.reason}</span>}</span>
                <span className="font-mono text-xs"><span className="text-muted">{when(e.recorded_at)}</span> {amount(e.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      {i.due_changes.length > 0 && (
        <Section title="Due date changes" count={i.due_changes.length}>
          <ul className="divide-y divide-line text-sm">
            {i.due_changes.map((c) => (
              <li key={c.changed_at} className="flex flex-wrap justify-between gap-2 py-1.5">
                <span>{day(c.from_on)} → {day(c.to_on)}<span className="text-muted"> — {c.reason}</span></span>
                <span className="font-mono text-xs text-muted">{when(c.changed_at)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Section title="The customer">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {can.reminder && owing && <Button size="sm" variant="outline" onClick={() => { reminder.reset(); setOpen("reminder"); }}>Remind them…</Button>}
          {can.statement && <Button size="sm" variant="outline" onClick={() => { statement.reset(); setOpen("statement"); }}>Send a statement…</Button>}
          <CaseRef caseRef={`invoice:${i.id}`} linked={can.cases} />
        </div>
      </Section>

      {open === "pay" && (
        <FormDialog title={`Payment on ${i.number}`} confirm="Record the payment" onClose={close} pending={pay.isPending} error={pay.error}
          fields={[{ name: "amount", label: "Amount (LKR)", type: "number", required: true, initial: String(i.owed) },
            { name: "method", label: "How", type: "select", options: METHODS }]}
          onSubmit={(v) => pay.mutate({ amount: numberOrNull(v.amount) ?? 0, method: v.method }, { onSuccess: close })} />
      )}
      {open === "credit" && (
        <FormDialog title={`Credit note on ${i.number}`} confirm="Issue the credit note — it cannot be undone" destructive onClose={close}
          pending={credit.isPending} error={credit.error}
          fields={[{ name: "amount", label: "Amount (LKR)", type: "number", required: true },
            { name: "reason", label: "Why", type: "textarea", required: true }]}
          onSubmit={(v) => credit.mutate({ amount: numberOrNull(v.amount) ?? 0, reason: v.reason }, { onSuccess: close })} />
      )}
      {open === "refund" && (
        <FormDialog title={`Refund on ${i.number}`} confirm="Refund — it cannot be undone" destructive onClose={close}
          pending={refund.isPending} error={refund.error}
          fields={[{ name: "amount", label: "Amount (LKR)", type: "number", required: true, initial: String(-i.owed) },
            { name: "method", label: "How", type: "select", options: METHODS },
            { name: "reason", label: "Why", type: "textarea", required: true }]}
          onSubmit={(v) => refund.mutate({ amount: numberOrNull(v.amount) ?? 0, method: v.method, reason: v.reason }, { onSuccess: close })} />
      )}
      {open === "writeoff" && (
        <FormDialog title={`Write off ${lkr(i.owed)} on ${i.number}`} confirm="Write it off — it cannot be undone" destructive onClose={close}
          pending={writeoff.isPending} error={writeoff.error}
          fields={[{ name: "reason", label: "Why", type: "textarea", required: true }]}
          onSubmit={(v) => writeoff.mutate(v.reason, { onSuccess: close })} />
      )}
      {open === "due" && (
        <FormDialog title={`Change when ${i.number} is due`}
          description="New terms agreed with the customer. A date before today makes it overdue at once. The change and its reason stay on the invoice."
          confirm="Change the due date" onClose={close} pending={due.isPending} error={due.error}
          fields={[{ name: "due_on", label: "Due on", type: "date", required: true, initial: i.due_on ?? undefined },
            { name: "reason", label: "Why", type: "textarea", required: true }]}
          onSubmit={(v) => due.mutate({ due_on: v.due_on, reason: v.reason }, { onSuccess: close })} />
      )}
      {open === "reminder" && (
        <FormDialog title="Remind the customer?" description={`This emails the customer now about the ${lkr(i.owed)} owed on ${i.number}.`}
          confirm="Email the reminder" fields={[]} onClose={close} pending={reminder.isPending} error={reminder.error}
          onSubmit={() => reminder.mutate(undefined, { onSuccess: close })} />
      )}
      {open === "statement" && (
        <FormDialog title="Send a statement?" description="This emails the customer a statement of everything they owe, now."
          confirm="Email the statement" fields={[]} onClose={close} pending={statement.isPending} error={statement.error}
          onSubmit={() => statement.mutate(undefined, { onSuccess: close })} />
      )}
    </div>
  );
}
