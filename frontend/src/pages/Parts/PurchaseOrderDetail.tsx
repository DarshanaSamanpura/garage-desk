import { useState, type ReactElement } from "react";
import { Link, useParams } from "react-router-dom";
import { usePoStep, usePurchaseOrder } from "./hooks";
import { PO_WORDS } from "./words";
import { CaseRef } from "../../components/CaseRef";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { PageHeader, Section } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { StatusChip } from "../../components/StatusChip";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";
import { amount, lkr, when } from "../../lib/money";

/** One purchase order: its lines and total, sending it to the supplier and receiving it. */
export default function PurchaseOrderDetail(): ReactElement {
  const { orderId = "" } = useParams();
  const order = usePurchaseOrder(orderId);
  const can = { send: useCan("purchase_order:send"), receive: useCan("purchase_order:receive"), cases: useCan("org_process:read_case") };
  const step = usePoStep(orderId);
  const [confirm, setConfirm] = useState<"send" | "receive" | null>(null);

  if (order.isPending) return <div className="p-4"><Spinner label="Loading the order" /></div>;
  if (order.error) return <Refusal error={order.error} className="m-4" />;
  const o = order.data;

  return (
    <div>
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-2"><Link to="/purchase-orders" className="text-muted hover:text-fg">Purchase orders</Link> /
          <span className="font-mono">{o.id.slice(0, 8)}</span><StatusChip tone={PO_WORDS[o.status][1]}>{PO_WORDS[o.status][0]}</StatusChip></span>}
        intro={<>{o.supplier ?? "Supplier"} · drafted {when(o.created_at)}{o.sent_at && ` · sent ${when(o.sent_at)}`}{o.received_at && ` · received ${when(o.received_at)}`}</>}
        action={<div className="flex gap-2">
          {can.send && o.status === "draft" && <Button size="sm" onClick={() => { step.reset(); setConfirm("send"); }}>Send to the supplier…</Button>}
          {can.receive && o.status === "sent" && <Button size="sm" onClick={() => { step.reset(); setConfirm("receive"); }}>The parts arrived…</Button>}
        </div>} />
      <Section title="Lines" count={o.lines.length}>
        <table className="w-full text-sm">
          <thead><tr className="border-b border-line text-left text-xs text-muted">
            <th scope="col" className="py-1.5 pr-3 font-medium">Part</th>
            <th scope="col" className="py-1.5 pr-3 text-right font-medium">Quantity</th>
            <th scope="col" className="py-1.5 text-right font-medium">Unit cost (LKR)</th>
          </tr></thead>
          <tbody>
            {o.lines.map((l) => (
              <tr key={l.stock_item_id} className="border-b border-line">
                <td className="py-2 pr-3"><span className="font-mono">{l.part_no}</span> {l.name}{l.part_request_id && <span className="text-xs text-muted"> · for a job</span>}</td>
                <td className="py-2 pr-3 text-right font-mono tabular-nums">{l.quantity}</td>
                <td className="py-2 text-right font-mono tabular-nums">{amount(l.cost_price)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><th scope="row" className="py-2 pr-3 text-left">Total</th><td /><td className="py-2 text-right font-mono font-semibold tabular-nums">{lkr(o.total)}</td></tr></tfoot>
        </table>
      </Section>
      <Section title="History"><CaseRef caseRef={`purchase_order:${o.id}`} linked={can.cases} /></Section>
      <ConfirmDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm === "send" ? "Send this order?" : "Receive this order?"}
        confirm={confirm === "send" ? "Email it to the supplier" : "Put the parts into stock"}
        pending={step.isPending} error={step.error}
        onConfirm={() => confirm && step.mutate(confirm, { onSuccess: () => setConfirm(null) })}>
        {confirm === "send"
          ? `This emails the order to ${o.supplier ?? "the supplier"} now. It cannot be unsent.`
          : "The parts go into stock and are reserved for the jobs they were ordered for."}
      </ConfirmDialog>
    </div>
  );
}
