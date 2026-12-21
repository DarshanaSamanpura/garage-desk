import { useState, type ReactElement } from "react";
import { useNavigate } from "react-router-dom";
import { useDraftPo, useSupplierChoices } from "../hooks";
import { useStockSearch } from "../../Workshop/hooks";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Input } from "../../../components/ui/Input";
import { Label } from "../../../components/ui/Label";
import { Select } from "../../../components/ui/Select";
import { useDebounced } from "../../../lib/debounce";

/** A line of the order. One ordered for a part request carries it, at the quantity asked for,
 *  so receiving the order reserves the part for that job. */
export interface OrderLine { stock_item_id: string; label: string; quantity: number; part_request_id?: string }

const key = (l: OrderLine): string => `${l.stock_item_id}:${l.part_request_id ?? ""}`;

/** Choose a supplier, then add lines found by searching stock; `start` is a request's line. */
export function DraftOrderDialog({ start, onClose }: { start?: OrderLine; onClose: () => void }): ReactElement {
  const suppliers = useSupplierChoices();
  const [supplier, setSupplier] = useState("");
  const [q, setQ] = useState("");
  const stock = useStockSearch(useDebounced(q));
  const [lines, setLines] = useState<OrderLine[]>(start ? [start] : []);
  const draft = useDraftPo();
  const navigate = useNavigate();
  const chosen = supplier || suppliers.data?.[0]?.id || "";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} className="w-full max-w-lg">
      <DialogHeader><DialogTitle>Draft a purchase order</DialogTitle></DialogHeader>
      <div className="mt-3 space-y-3 text-sm">
        <div className="space-y-1">
          <Label htmlFor="po-supplier">Supplier</Label>
          <Select id="po-supplier" value={chosen} onChange={(e) => setSupplier(e.target.value)}>
            {(suppliers.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}{s.email ? "" : " (no email)"}</option>)}
          </Select>
          <Refusal error={suppliers.error} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="po-search">Add a part</Label>
          <Input id="po-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Part number or name" />
          {q.trim() && (
            <ul aria-label="Parts found" className="max-h-40 overflow-y-auto border border-line">
              {(stock.data ?? []).map((s) => (
                <li key={s.id}>
                  <button type="button" className="w-full px-3 py-1.5 text-left hover:bg-raised"
                    onClick={() => { if (!lines.some((l) => key(l) === `${s.id}:`)) setLines([...lines, { stock_item_id: s.id, label: `${s.part_no} ${s.name}`, quantity: 1 }]); setQ(""); }}>
                    <span className="font-mono">{s.part_no}</span> {s.name} <span className="text-muted">· {s.on_hand - s.reserved} free</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {lines.length > 0 && (
          <ul aria-label="Lines" className="space-y-1">
            {lines.map((l, i) => (
              <li key={key(l)} className="flex items-center gap-2">
                <span className="flex-1">{l.label}{l.part_request_id && <span className="text-muted"> · for the job</span>}</span>
                {l.part_request_id
                  ? <span className="w-20 text-right font-mono">× {l.quantity}</span>
                  : <Input type="number" min={1} value={l.quantity} aria-label={`Quantity of ${l.label}`} className="w-20 py-1"
                      onChange={(e) => setLines(lines.map((x, j) => j === i ? { ...x, quantity: Number(e.target.value) } : x))} />}
                <Button size="sm" variant="ghost" onClick={() => setLines(lines.filter((_, j) => j !== i))} aria-label={`Remove ${l.label}`}>Remove</Button>
              </li>
            ))}
          </ul>
        )}
        {start && <p className="text-xs text-muted">Receiving this order reserves the part for the job. To order more for the shelf, add the part again as its own line.</p>}
        <Refusal error={draft.error} />
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button disabled={!chosen || lines.length === 0 || draft.isPending}
          onClick={() => draft.mutate({ supplier_id: chosen, lines: lines.map(({ stock_item_id, quantity, part_request_id }) =>
            part_request_id ? { stock_item_id, quantity, part_request_id } : { stock_item_id, quantity }) },
            { onSuccess: (po) => navigate(`/purchase-orders/${po.id}`) })}>
          Save the draft
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
