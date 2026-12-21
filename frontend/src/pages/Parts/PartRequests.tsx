import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import { DraftOrderDialog } from "./components/DraftOrderDialog";
import { usePartRequests, useReserve } from "./hooks";
import { Empty, LoadMore, PageHeader } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import { useCan } from "../../lib/entitlements";
import { when } from "../../lib/money";
import type { PartRequest, PartRequestStatus } from "../../types/garage";
import { PART_WORDS } from "../Workshop/words";

const TABS: PartRequestStatus[] = ["requested", "reserved", "on_order", "issued"];

/** What mechanics asked the stores for, by where each stands; reserve from stock. */
export default function PartRequests(): ReactElement {
  const [status, setStatus] = useState<PartRequestStatus>("requested");
  const list = usePartRequests(status);
  return (
    <div>
      <PageHeader title="Part requests" intro="Reserve a part from stock for its job; order what is not in stock, and it is reserved for the job when it arrives." />
      <Tabs value={status} onValueChange={(v) => setStatus(TABS.find((t) => t === v) ?? "requested")} className="px-4 py-3">
        <TabsList>{TABS.map((t) => <TabsTrigger key={t} value={t}>{PART_WORDS[t][0]}</TabsTrigger>)}</TabsList>
        <TabsContent value={status}>
          {list.isPending ? <Spinner label="Loading requests" /> : list.error ? <Refusal error={list.error} />
            : list.data.length === 0 ? <Empty>None.</Empty>
            : <ul className="divide-y divide-line">{list.data.map((r) => <Row key={r.id} request={r} />)}</ul>}
            <LoadMore list={list.list} noun="requests" />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Row({ request: r }: { request: PartRequest }): ReactElement {
  const canReserve = useCan("stock:reserve");
  const canJob = useCan("job:read");
  const canOrder = useCan("purchase_order:draft");
  const reserve = useReserve();
  const [ordering, setOrdering] = useState(false);
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <span>{r.part ?? "Part"} <span className="font-mono text-muted">× {r.quantity}</span></span>
      <span className="flex items-center gap-3 text-xs text-muted">
        {canJob && <Link to={`/jobs/${r.job_id}`} className="text-neutral hover:text-fg">the job</Link>}
        {when(r.requested_at)}
        {canReserve && r.status === "requested" && (
          <Button size="sm" variant="outline" disabled={reserve.isPending} onClick={() => reserve.mutate(r.id)}>Reserve from stock</Button>
        )}
        {canOrder && r.status === "requested" && <Button size="sm" variant="outline" onClick={() => setOrdering(true)}>Order it…</Button>}
      </span>
      <Refusal error={reserve.error} className="w-full" />
      {ordering && <DraftOrderDialog onClose={() => setOrdering(false)}
        start={{ stock_item_id: r.stock_item_id, label: r.part ?? "Part", quantity: r.quantity, part_request_id: r.id }} />}
    </li>
  );
}
