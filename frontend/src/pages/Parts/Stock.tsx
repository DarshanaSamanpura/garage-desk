import { useState, type ReactElement } from "react";
import { useAddStockItem, useReorderLevel, useStock, useSupplierChoices } from "./hooks";
import { FormDialog } from "../../components/FormDialog";
import { Empty, LoadMore, PageHeader } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Spinner } from "../../components/ui/Spinner";
import { useDebounced } from "../../lib/debounce";
import { useCan } from "../../lib/entitlements";
import { numberOrNull, orNull } from "../../lib/forms";
import { amount } from "../../lib/money";
import { cn } from "../../lib/utils";
import type { StockItem } from "../../types/garage";

/** The garage's parts: what is on hand, reserved and free, and when to reorder. */
export default function Stock(): ReactElement {
  const [query, setQuery] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const stock = useStock(useDebounced(query), lowOnly);
  const canAdd = useCan("stock:create");
  const add = useAddStockItem();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<StockItem | null>(null);
  const prices = (stock.data ?? []).some((s) => s.cost_price !== undefined || s.sell_price !== undefined);

  return (
    <div>
      <PageHeader title="Stock" intro="Free is what is on hand less what is reserved for jobs."
        action={canAdd && <Button size="sm" onClick={() => { add.reset(); setAdding(true); }}>Add a part</Button>} />
      <div className="space-y-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Part number or name"
            aria-label="Search stock" className="max-w-xs py-1" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} className="h-4 w-4 accent-accent" />
            Only at or below the reorder level
          </label>
        </div>
        {stock.isPending ? <Spinner label="Loading stock" /> : stock.error ? <Refusal error={stock.error} />
          : stock.data.length === 0 ? <Empty>No parts match.</Empty> : (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-muted">
                <th scope="col" className="py-1.5 pr-3 font-medium">Part</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-medium">On hand</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-medium">Reserved</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-medium">Free</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-medium">Reorder at</th>
                {prices && <th scope="col" className="py-1.5 pr-3 text-right font-medium">Cost / sell</th>}
                <th scope="col" className="py-1.5"><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody>{stock.data.map((s) => <Row key={s.id} item={s} prices={prices} onEdit={() => setEditing(s)} />)}</tbody>
            </table>
          )}
        <LoadMore list={stock.list} noun="parts" />
      </div>
      {adding && (
        <FormDialog title="Add a part" confirm="Add it" onClose={() => setAdding(false)} pending={add.isPending} error={add.error}
          fields={[{ name: "part_no", label: "Part number", required: true }, { name: "name", label: "Name", required: true },
            { name: "cost", label: "Cost price (LKR)", type: "number", required: true },
            { name: "sell", label: "Sell price (LKR)", type: "number", required: true }]}
          onSubmit={(v) => add.mutate({ part_no: v.part_no, name: v.name, cost_price: numberOrNull(v.cost) ?? 0,
            sell_price: numberOrNull(v.sell) ?? 0 }, { onSuccess: () => setAdding(false) })} />
      )}
      {editing && <ReorderDialog item={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function Row({ item: s, prices, onEdit }: { item: StockItem; prices: boolean; onEdit: () => void }): ReactElement {
  const canUpdate = useCan("stock:update");
  const free = s.on_hand - s.reserved;
  return (
    <tr className="border-b border-line">
      <td className="py-2 pr-3"><span className="font-mono">{s.part_no}</span> {s.name}</td>
      <td className="py-2 pr-3 text-right font-mono tabular-nums">{s.on_hand}</td>
      <td className="py-2 pr-3 text-right font-mono tabular-nums">{s.reserved}</td>
      <td className={cn("py-2 pr-3 text-right font-mono tabular-nums", free <= s.reorder_level && "text-accent")}>{free}</td>
      <td className="py-2 pr-3 text-right font-mono tabular-nums">{s.reorder_level}</td>
      {prices && <td className="py-2 pr-3 text-right font-mono tabular-nums">{amount(s.cost_price)} / {amount(s.sell_price)}</td>}
      <td className="py-2 text-right">{canUpdate && <Button size="sm" variant="ghost" onClick={onEdit} aria-label={`Reorder level for ${s.part_no}`}>Reorder…</Button>}</td>
    </tr>
  );
}

function ReorderDialog({ item, onClose }: { item: StockItem; onClose: () => void }): ReactElement {
  const canSuppliers = useCan("supplier:list");
  const suppliers = useSupplierChoices(canSuppliers);
  const save = useReorderLevel(item.id);
  return (
    <FormDialog key={suppliers.data?.length ?? 0} title={`Reorder ${item.part_no}`} confirm="Save" onClose={onClose}
      pending={save.isPending} error={save.error}
      fields={[{ name: "level", label: "Reorder when free stock is at or below", type: "number", required: true, initial: String(item.reorder_level) },
        ...(canSuppliers ? [{ name: "supplier", label: "Usual supplier", type: "select" as const, initial: item.preferred_supplier_id ?? "",
          options: [["", "None"] as const, ...(suppliers.data ?? []).map((s) => [s.id, s.name] as const)] }] : [])]}
      onSubmit={(v) => save.mutate({ reorder_level: numberOrNull(v.level) ?? 0, preferred_supplier_id: orNull(v.supplier) },
        { onSuccess: onClose })} />
  );
}
