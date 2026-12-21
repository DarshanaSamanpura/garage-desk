import { useState, type FormEvent, type ReactElement } from "react";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { Section } from "../../../components/Page";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Label } from "../../../components/ui/Label";
import { Select } from "../../../components/ui/Select";
import { useCan } from "../../../lib/entitlements";
import { numberOrNull } from "../../../lib/forms";
import { amount, lkr } from "../../../lib/money";
import type { BillReading, PurchaseOrder } from "../../../types/garage";
import { usePurchaseOrderChoices } from "../../Parts/hooks";
import { useEnterBill, useReadBill } from "../hooks";

type Reading = BillReading["reading"];
interface LineDraft { description: string; quantity: string; amount: string }
interface Draft { number: string; date: string; total: string; lines: LineDraft[] }

const EMPTY_LINE: LineDraft = { description: "", quantity: "", amount: "" };

/** The bill itself — a PDF in the browser's viewer, an image as an image. */
export function DocumentView({ url, contentType, name }: { url: string | null; contentType: string; name: string }): ReactElement {
  return (
    <section aria-label="The document" className="min-h-64 rounded-ds-lg border border-line bg-surface p-3">
      {!url ? <p className="text-sm text-muted">{name}</p>
        : contentType === "application/pdf"
          ? <object data={url} type="application/pdf" aria-label={name} className="h-96 w-full">{name}</object>
          : <img src={url} alt={`The bill: ${name}`} className="max-h-96 w-full object-contain" />}
    </section>
  );
}

function draftOf(r: Reading | null): Draft {
  if (!r) return { number: "", date: "", total: "", lines: [{ ...EMPTY_LINE }] };
  const text = (n: number | null | undefined): string => (n === null || n === undefined ? "" : String(n));
  return { number: r.bill_number ?? "", date: r.bill_date ?? "", total: text(r.total),
    lines: r.lines.length ? r.lines.map((l) => ({ description: l.description, quantity: text(l.quantity), amount: text(l.amount) }))
      : [{ ...EMPTY_LINE }] };
}

/**
 * Entering a supplier bill (Decision 85): a person types its figures, or reads an
 * uploaded bill to fill them, checks and corrects them, and records it against its
 * purchase order. The server checks the bill against the order; a recorded bill is
 * permanent, so recording asks first.
 */
export function BillForm({ documentId, already }: { documentId?: string; already?: Reading | null }): ReactElement {
  const canRead = useCan("supplier_bill:read_document");
  const read = useReadBill();
  const [draft, setDraft] = useState<Draft>(() => draftOf(already ?? null));
  const [reading, setReading] = useState<Reading | null>(already ?? null);
  const [confirming, setConfirming] = useState(false);
  const orders = useBillableOrders();
  const enter = useEnterBill();
  const ref = reading?.purchase_order_ref?.toLowerCase() ?? "";
  const named = orders.list.find((o) => ref && o.id.toLowerCase().startsWith(ref));
  const [chosen, setChosen] = useState("");
  // never a silent default: a bill recorded against the wrong order cannot be undone
  const orderId = chosen || named?.id || "";
  const order = orders.list.find((o) => o.id === orderId);

  if (enter.isSuccess) {
    return <p role="status" className="text-sm text-positive">Recorded as bill {enter.data.bill_number} against its order.</p>;
  }

  function fill(): void {
    if (!documentId) return;
    read.mutate(documentId, { onSuccess: (r) => { setReading(r.reading); setDraft(draftOf(r.reading)); } });
  }
  function submit(e: FormEvent): void {
    e.preventDefault();
    enter.reset();
    setConfirming(true);
  }
  function record(): void {
    enter.mutate({ purchase_order_id: orderId, bill_number: draft.number.trim(), bill_date: draft.date || null,
      total: numberOrNull(draft.total) ?? 0, document_id: documentId ?? null,
      lines: draft.lines.filter((l) => l.description.trim() || l.amount).map((l) => ({
        description: l.description.trim(), quantity: numberOrNull(l.quantity), amount: numberOrNull(l.amount) ?? 0 })) },
    { onSuccess: () => setConfirming(false) });
  }

  return (
    <>
    <form onSubmit={submit} className="space-y-3">
      {documentId && canRead && (
        <Section title="Read it for me" className="rounded-ds-lg border px-3"
          action={<Button type="button" size="sm" variant="outline" disabled={read.isPending} onClick={fill}>
            {read.isPending ? "Reading…" : reading ? "Read it again" : "Read it"}</Button>}>
          <p className="text-sm text-muted">{reading ? "Filled in from the bill. Check every figure against the document before recording."
            : "Fills in the fields below from the uploaded bill, or type them yourself."}</p>
          <Refusal error={read.error} />
        </Section>
      )}
      <Section title="The bill" className="rounded-ds-lg border px-3">
        <div className="space-y-3 text-sm">
          <div className="space-y-1">
            <Label htmlFor="bill-order">Against purchase order</Label>
            <Select id="bill-order" required value={orderId} onChange={(e) => setChosen(e.target.value)}>
              <option value="" disabled>Choose the order…</option>
              {orders.list.map((o) => <option key={o.id} value={o.id}>{o.id.slice(0, 8)} · {o.supplier} · {amount(o.total)}</option>)}
            </Select>
            {orders.list.length === 0 && !orders.pending && <p className="text-xs text-muted">No sent or received orders to bill.</p>}
            {named && <p className="text-xs text-muted">The bill names this order.</p>}
            <SupplierCheck reading={reading} order={order} />
            <Refusal error={orders.error} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="bill-number">Bill number</Label>
              <Input id="bill-number" required value={draft.number} onChange={(e) => setDraft({ ...draft, number: e.target.value })} /></div>
            <div className="space-y-1"><Label htmlFor="bill-date">Dated</Label>
              <Input id="bill-date" type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} /></div>
          </div>
          <Lines lines={draft.lines} onChange={(lines) => setDraft({ ...draft, lines })} />
          <div className="max-w-xs space-y-1"><Label htmlFor="bill-total">Total (LKR)</Label>
            <Input id="bill-total" type="number" step="0.01" min="0" required value={draft.total}
              onChange={(e) => setDraft({ ...draft, total: e.target.value })} /></div>
          <SumCheck draft={draft} />
          <Button type="submit" disabled={!orderId}>Record the bill…</Button>
        </div>
      </Section>
    </form>
    {/* outside the form, so its buttons never submit it */}
    <ConfirmDialog open={confirming} onOpenChange={setConfirming} title="Record this bill?" confirm="Record it"
        onConfirm={record} pending={enter.isPending} error={enter.error}>
        Bill {draft.number || "—"} for {lkr(numberOrNull(draft.total))} against order {orderId.slice(0, 8)}. A recorded bill cannot be
        changed; Garage Desk checks it against the order first.
    </ConfirmDialog>
    </>
  );
}

function Lines({ lines, onChange }: { lines: LineDraft[]; onChange: (lines: LineDraft[]) => void }): ReactElement {
  const set = (i: number, patch: Partial<LineDraft>): void => onChange(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">Lines</legend>
      {lines.map((l, i) => (
        <div key={i} className="grid grid-cols-[1fr_5rem_8rem_auto] items-center gap-2">
          <Input aria-label={`Line ${i + 1}: what`} value={l.description} placeholder="Rear wiper motor" onChange={(e) => set(i, { description: e.target.value })} />
          <Input aria-label={`Line ${i + 1}: quantity`} type="number" min="0" step="any" value={l.quantity} onChange={(e) => set(i, { quantity: e.target.value })} />
          <Input aria-label={`Line ${i + 1}: amount (LKR)`} type="number" min="0" step="0.01" value={l.amount} onChange={(e) => set(i, { amount: e.target.value })} />
          <Button type="button" size="sm" variant="ghost" disabled={lines.length === 1} aria-label={`Remove line ${i + 1}`}
            onClick={() => onChange(lines.filter((_, j) => j !== i))}>Remove</Button>
        </div>
      ))}
      <Button type="button" size="sm" variant="outline" onClick={() => onChange([...lines, { ...EMPTY_LINE }])}>Add a line</Button>
    </fieldset>
  );
}

/** The lines' sum beside the total, so a mismatch shows before Garage Desk refuses it. */
function SumCheck({ draft }: { draft: Draft }): ReactElement {
  const sum = draft.lines.reduce((s, l) => s + (numberOrNull(l.amount) ?? 0), 0);
  const total = numberOrNull(draft.total);
  const off = total !== null && Math.abs(sum - total) > 0.01;
  return <p className={off ? "text-xs text-negative" : "text-xs text-muted"}>
    Lines add up to {lkr(sum)}{off ? `, not the total of ${lkr(total)}` : ""}.</p>;
}

/** A read bill whose supplier is not the order's — worth a second look before recording. */
function SupplierCheck({ reading, order }: { reading: Reading | null; order: PurchaseOrder | undefined }): ReactElement | null {
  const said = reading?.supplier_name?.trim().toLowerCase();
  const to = order?.supplier?.toLowerCase();
  if (!said || !to || said.includes(to) || to.includes(said)) return null;
  return <p className="text-xs text-negative">The bill says it is from {reading?.supplier_name}; this order is to {order?.supplier}.</p>;
}

/** Orders a bill can be recorded against: sent, or already received. */
function useBillableOrders(): { list: PurchaseOrder[]; pending: boolean; error: unknown } {
  const sent = usePurchaseOrderChoices("sent");
  const received = usePurchaseOrderChoices("received");
  const all = [...(sent.data ?? []), ...(received.data ?? [])];
  return { list: all.filter((o, i) => all.findIndex((x) => x.id === o.id) === i), pending: sent.isPending || received.isPending,
    error: sent.error ?? received.error };
}
