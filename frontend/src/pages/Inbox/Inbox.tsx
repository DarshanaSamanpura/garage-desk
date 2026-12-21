import { useCallback, useRef, useState, type ReactElement } from "react";
import { useParams } from "react-router-dom";
import { ItemDetail } from "./components/ItemDetail";
import { ItemRow, type RowApprover } from "./components/ItemRow";
import { LoadMore } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import { useCan } from "../../lib/entitlements";
import { useInbox } from "../../lib/inbox";
import { useActingSeatId } from "../../lib/seats";
import { cn } from "../../lib/utils";
import type { ItemSummary } from "../../types/inbox";

type View = "open" | "decided" | "all";

/**
 * The inbox (AGENT.md §8): what agents may not settle alone, most urgent first.
 * The list sits beside the request it opens. Several can be ticked and
 * approved in one click — each still approved separately, at the version its
 * row shows, so the server's one-item-per-decision holds.
 */
export default function Inbox(): ReactElement {
  const { itemId } = useParams();
  const [view, setView] = useState<View>("open");
  const open = useInbox("open");
  const all = useInbox("all");
  const source = view === "open" ? open : all;
  const items: ItemSummary[] = source.items.filter((i) =>
    view === "decided" ? i.state !== "open" : true);

  return (
    <div className="flex h-full min-h-0">
      <Tabs value={view} onValueChange={(v) => setView(v === "decided" || v === "all" ? v : "open")}
        className={cn("w-full gap-0 border-r border-line md:w-96 md:shrink-0", itemId && "hidden md:flex")}>
        <div className="border-b border-line px-3 py-2">
          <h1 className="text-lg font-semibold">Inbox</h1>
          <p className="text-xs text-muted">Most urgent first. Undecided requests move up the chart when their time runs out.</p>
          <TabsList className="mt-2">
            <TabsTrigger value="open">Needs you{open.total !== undefined ? ` · ${open.total}` : ""}</TabsTrigger>
            <TabsTrigger value="decided">Decided</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value={view} className="flex min-h-0 flex-1 flex-col pt-0">
          {source.query.isPending ? (
            <div className="p-3"><Spinner label="Loading the inbox" /></div>
          ) : source.query.error ? (
            <Refusal error={source.query.error} className="m-3" />
          ) : (
            <>
              <ItemList key={view} items={items} selectedId={itemId ?? null} empty={view === "open" ? "Nothing needs you." : "Nothing here."} />
              <div className="px-3"><LoadMore list={source} noun="requests" /></div>
            </>
          )}
        </TabsContent>
      </Tabs>
      <div className={cn("min-w-0 flex-1 overflow-y-auto", !itemId && "hidden md:block")}>
        {itemId ? <ItemDetail key={itemId} itemId={itemId} />
          : <p className="p-4 text-sm text-muted">Choose a request to read it.</p>}
      </div>
    </div>
  );
}

function ItemList({ items, selectedId, empty }: { items: ItemSummary[]; selectedId: string | null; empty: string }): ReactElement {
  const acting = useActingSeatId();
  const canDecide = useCan("inbox:decide");
  const approvers = useRef(new Map<string, RowApprover>());
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [running, setRunning] = useState(false);
  const [outcome, setOutcome] = useState<{ approved: number; refused: { title: string; error: unknown }[] } | null>(null);

  const register = useCallback((id: string, approve: RowApprover | null) => {
    if (approve) approvers.current.set(id, approve);
    else approvers.current.delete(id);
  }, []);
  const tick = (id: string, on: boolean): void => {
    const next = new Set(ticked);
    if (on) next.add(id);
    else next.delete(id);
    setTicked(next);
  };

  async function approveTicked(): Promise<void> {
    setRunning(true);
    const refused: { title: string; error: unknown }[] = [];
    let approved = 0;
    for (const item of items.filter((i) => ticked.has(i.id))) {
      const approve = approvers.current.get(item.id);
      if (!approve) continue;
      try {
        await approve();
        approved += 1;
      } catch (error) {
        refused.push({ title: item.title, error });
      }
    }
    setOutcome({ approved, refused });
    setTicked(new Set());
    setRunning(false);
  }

  const count = items.filter((i) => ticked.has(i.id)).length;
  return (
    <>
      {canDecide && count > 0 && (
        <div className="flex items-center justify-between gap-2 border-b border-line bg-raised px-3 py-2">
          <span className="text-sm">{count} selected</span>
          <Button size="sm" disabled={running} onClick={() => void approveTicked()}>
            Approve {count} {count === 1 ? "request" : "requests"}
          </Button>
        </div>
      )}
      {outcome && (
        <div role="status" className="space-y-1 border-b border-line px-3 py-2 text-sm">
          <p>Approved {outcome.approved}.{outcome.refused.length > 0 && ` ${outcome.refused.length} not approved:`}</p>
          {outcome.refused.map((r) => (
            <div key={r.title}>
              <p className="text-xs text-muted">{r.title}</p>
              <Refusal error={r.error} />
            </div>
          ))}
        </div>
      )}
      {items.length === 0 ? (
        <p className="p-3 text-sm text-muted">{empty}</p>
      ) : (
        <ul aria-label="Requests" className="flex-1 overflow-y-auto">
          {items.map((item) => (
            <ItemRow key={item.id} item={item} selected={item.id === selectedId} ticked={ticked.has(item.id)}
              onTick={tick} register={register} acting={acting} canDecide={canDecide} />
          ))}
        </ul>
      )}
    </>
  );
}
