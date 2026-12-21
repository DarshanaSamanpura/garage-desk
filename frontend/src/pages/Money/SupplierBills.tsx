import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import { METHODS, usePaySupplier, useSupplierBills, useWaitingDocuments } from "./hooks";
import { FormDialog } from "../../components/FormDialog";
import { Empty, LoadMore, PageHeader, Section } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";
import { numberOrNull } from "../../lib/forms";
import { amount, day, lkr, when } from "../../lib/money";
import type { SupplierBill } from "../../types/garage";

/**
 * Supplier bills and paying them (AGENT.md §5). Bills are recorded against
 * their purchase order — by the Parts agent, or by a person from an upload.
 * Paying a supplier cannot be undone, and says so.
 */
export default function SupplierBills(): ReactElement {
  const [unpaidOnly, setUnpaidOnly] = useState(true);
  const bills = useSupplierBills(unpaidOnly);
  const canEnter = useCan("supplier_bill:enter");
  const [paying, setPaying] = useState<SupplierBill | null>(null);
  return (
    <div>
      <PageHeader title="Supplier bills" intro="Each bill is checked against its purchase order when it is recorded."
        action={canEnter && <Link to="/supplier-bills/new" className="text-sm text-neutral hover:text-fg">Enter a bill</Link>} />
      <div className="space-y-3 px-4 py-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={unpaidOnly} onChange={(e) => setUnpaidOnly(e.target.checked)} className="h-4 w-4 accent-accent" />
          Only bills still to pay
        </label>
        {bills.isPending ? <Spinner label="Loading bills" /> : bills.error ? <Refusal error={bills.error} />
          : bills.data.length === 0 ? <Empty>None.</Empty> : (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-muted">
                <th scope="col" className="py-1.5 pr-3 font-medium">Supplier</th>
                <th scope="col" className="py-1.5 pr-3 font-medium">Bill</th>
                <th scope="col" className="py-1.5 pr-3 font-medium">Dated</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-medium">Total</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-medium">Still to pay</th>
                <th scope="col" className="py-1.5"><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody>{bills.data.map((b) => <Row key={b.id} bill={b} onPay={() => setPaying(b)} />)}</tbody>
            </table>
          )}
        <LoadMore list={bills.list} noun="bills" />
      </div>
      <Waiting />
      {paying && <PayDialog bill={paying} onClose={() => setPaying(null)} />}
    </div>
  );
}

/** Uploaded bills nobody has recorded yet — open one to review and record it (Decision 82). */
function Waiting(): ReactElement | null {
  const allowed = useCan("supplier_bill:list_documents");
  const documents = useWaitingDocuments(allowed);
  if (!allowed) return null;
  return (
    <Section title="Waiting to be recorded" count={documents.data?.length}>
      {documents.error ? <Refusal error={documents.error} />
        : !documents.data ? <Spinner label="Loading" />
        : documents.data.length === 0 ? <Empty>Nothing waiting.</Empty> : (
          <ul className="divide-y divide-line text-sm">
            {documents.data.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                <Link to={`/supplier-bills/documents/${d.id}`} className="text-neutral hover:text-fg">
                  {d.reading?.supplier_name || d.filename}{d.reading?.bill_number && ` · ${d.reading.bill_number}`}
                </Link>
                <span className="text-xs text-muted">{d.garage} · {d.status === "read" ? "read" : "not read yet"} · {when(d.uploaded_at)}</span>
              </li>
            ))}
          </ul>
        )}
    </Section>
  );
}

function Row({ bill: b, onPay }: { bill: SupplierBill; onPay: () => void }): ReactElement {
  const canPay = useCan("payable:pay");
  return (
    <tr className="border-b border-line">
      <td className="py-2 pr-3">{b.supplier ?? "—"}</td>
      <td className="py-2 pr-3 font-mono">{b.bill_number} <Link to={`/purchase-orders/${b.purchase_order_id}`} className="text-xs text-neutral hover:text-fg">order</Link></td>
      <td className="py-2 pr-3 font-mono text-xs">{day(b.bill_date)}</td>
      <td className="py-2 pr-3 text-right font-mono tabular-nums">{amount(b.total)}</td>
      <td className="py-2 pr-3 text-right font-mono tabular-nums">{amount(b.outstanding)}</td>
      <td className="py-2 text-right">{canPay && b.outstanding > 0 && <Button size="sm" variant="outline" onClick={onPay}>Pay…</Button>}</td>
    </tr>
  );
}

function PayDialog({ bill, onClose }: { bill: SupplierBill; onClose: () => void }): ReactElement {
  const pay = usePaySupplier(bill.id);
  return (
    <FormDialog title={`Pay ${bill.supplier ?? "the supplier"} for ${bill.bill_number}`} confirm="Pay — it cannot be undone" destructive
      description={`${lkr(bill.outstanding)} still to pay.`} onClose={onClose} pending={pay.isPending} error={pay.error}
      fields={[{ name: "amount", label: "Amount (LKR)", type: "number", required: true, initial: String(bill.outstanding) },
        { name: "method", label: "How", type: "select", options: METHODS }]}
      onSubmit={(v) => pay.mutate({ amount: numberOrNull(v.amount) ?? 0, method: v.method }, { onSuccess: onClose })} />
  );
}
