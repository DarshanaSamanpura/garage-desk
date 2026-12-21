import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import { DraftOrderDialog } from "./components/DraftOrderDialog";
import { usePurchaseOrders } from "./hooks";
import { Empty, LoadMore, PageHeader } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { StatusChip } from "../../components/StatusChip";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import { useCan } from "../../lib/entitlements";
import { amount, day } from "../../lib/money";
import type { PurchaseOrderStatus } from "../../types/garage";
import { PO_WORDS } from "./words";

type View = "open" | PurchaseOrderStatus;

/** Purchase orders: drafted, sent to the supplier, received into stock. */
export default function PurchaseOrders(): ReactElement {
  const [view, setView] = useState<View>("open");
  const orders = usePurchaseOrders(view === "open" ? null : view);
  const canDraft = useCan("purchase_order:draft");
  const [drafting, setDrafting] = useState(false);

  return (
    <div>
      <PageHeader title="Purchase orders" intro="Sending emails the order to the supplier; receiving puts the parts into stock and reserves them for their jobs."
        action={canDraft && <Button size="sm" onClick={() => setDrafting(true)}>Draft an order</Button>} />
      <Tabs value={view} onValueChange={(v) => setView((["open", "draft", "sent", "received"] as const).find((t) => t === v) ?? "open")} className="px-4 py-3">
        <TabsList>
          <TabsTrigger value="open">Open</TabsTrigger><TabsTrigger value="draft">Drafts</TabsTrigger>
          <TabsTrigger value="sent">Sent</TabsTrigger><TabsTrigger value="received">Received</TabsTrigger>
        </TabsList>
        <TabsContent value={view}>
          {orders.isPending ? <Spinner label="Loading orders" /> : orders.error ? <Refusal error={orders.error} />
            : orders.data.length === 0 ? <Empty>None.</Empty> : (
              <table className="w-full text-sm">
                <thead><tr className="border-b border-line text-left text-xs text-muted">
                  <th scope="col" className="py-1.5 pr-3 font-medium">Order</th>
                  <th scope="col" className="py-1.5 pr-3 font-medium">Supplier</th>
                  <th scope="col" className="py-1.5 pr-3 font-medium">Status</th>
                  <th scope="col" className="py-1.5 pr-3 font-medium">Drafted</th>
                  <th scope="col" className="py-1.5 text-right font-medium">Total (LKR)</th>
                </tr></thead>
                <tbody>
                  {orders.data.map((o) => (
                    <tr key={o.id} className="border-b border-line hover:bg-raised">
                      <td className="py-2 pr-3"><Link to={`/purchase-orders/${o.id}`} className="font-mono text-neutral hover:text-fg">{o.id.slice(0, 8)}</Link></td>
                      <td className="py-2 pr-3">{o.supplier ?? "—"}</td>
                      <td className="py-2 pr-3"><StatusChip tone={PO_WORDS[o.status][1]}>{PO_WORDS[o.status][0]}</StatusChip></td>
                      <td className="py-2 pr-3 font-mono text-xs">{day(o.created_at)}</td>
                      <td className="py-2 text-right font-mono tabular-nums">{amount(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          <LoadMore list={orders.list} noun="orders" />
        </TabsContent>
      </Tabs>
      {drafting && <DraftOrderDialog onClose={() => setDrafting(false)} />}
    </div>
  );
}
