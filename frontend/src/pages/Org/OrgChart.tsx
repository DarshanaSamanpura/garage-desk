import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactElement } from "react";
import { ChartList } from "./components/ChartList";
import { ChartTree } from "./components/ChartTree";
import { PositionPanel } from "./components/PositionPanel";
import { useChart } from "./hooks";
import { buildTree, pathTo } from "./tree";
import { PageHeader } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Spinner } from "../../components/ui/Spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import { useCan } from "../../lib/entitlements";
import { useEveryPage } from "../../lib/everyPage";
import { useActingSeatId } from "../../lib/seats";
import type { AgentSeat } from "../../types/org";

/**
 * The organization chart (AGENT.md §3 → Organization and agents): the live
 * chart drawn top-down, with a list as its text alternative. AGENT.md keeps
 * only the starting chart; people change this one here, within the change
 * policy (§10), which the server enforces.
 */
export default function OrgChart(): ReactElement {
  const chart = useChart();
  const own = useActingSeatId();
  const [view, setView] = useState("chart");
  const [selected, setSelected] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [find, setFind] = useState("");
  const [notFound, setNotFound] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const tree = useMemo(() => buildTree(chart.data ?? []), [chart.data]);
  // Agents the person manages that are stopped, marked on the chart (Decision 101).
  const agents = useEveryPage<AgentSeat>(["org", "agents", "all"], "/api/org/agents", {},
                                         { enabled: useCan("org_agent:list") });
  const stopped = useMemo(() => new Set((agents.data ?? []).filter((a) => a.stopped).map((a) => a.id)), [agents.data]);

  // Open the person's own branch the first time the chart arrives.
  useEffect(() => {
    if (own && chart.data && tree.byId.has(own)) setExpanded((e) => new Set([...e, ...pathTo(tree, own)]));
  }, [own, chart.data, tree]);

  function locate(e: FormEvent): void {
    e.preventDefault();
    const q = find.trim().toLowerCase();
    const hit = [...tree.byId.values()].find((p) => p.title.toLowerCase().includes(q)
      || p.holders.some((h) => (h.email ?? "").toLowerCase().includes(q)));
    setNotFound(!hit);
    if (!hit) return;
    setExpanded((prev) => new Set([...prev, ...pathTo(tree, hit.id)]));
    setSelected(hit.id);
    setView("chart");
    requestAnimationFrame(() => scroller.current
      ?.querySelector(`[data-position-id="${hit.id}"]`)?.scrollIntoView?.({ block: "center", inline: "center" }));
  }

  const toggle = (id: string): void => setExpanded((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const position = selected ? tree.byId.get(selected) : undefined;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title="Organization chart"
        intro="Who reports to whom, who holds each position, and the agents working beneath them. Select a box to change it."
        action={
          <form onSubmit={locate} className="flex gap-2">
            <Input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a position or person"
              aria-label="Find a position or person" className="w-56 py-1" />
            <Button type="submit" size="sm" variant="outline" disabled={!find.trim()}>Find</Button>
          </form>
        }
      />
      {notFound && <p role="status" className="px-4 pt-2 text-sm text-muted">Nothing on the chart matches “{find.trim()}”.</p>}
      {chart.isPending ? (
        <div className="p-4"><Spinner label="Loading the chart" /></div>
      ) : chart.error ? (
        <Refusal error={chart.error} className="m-4" />
      ) : (
        <div className="flex min-h-0 flex-1">
          <Tabs value={view} onValueChange={setView} className="min-w-0 flex-1 gap-0">
            <TabsList className="px-4">
              <TabsTrigger value="chart">Chart</TabsTrigger>
              <TabsTrigger value="list">List</TabsTrigger>
            </TabsList>
            <TabsContent value="chart" className="min-h-0 flex-1 overflow-auto pt-0">
              <div ref={scroller}>
                <ChartTree tree={tree} expanded={expanded} onToggle={toggle} selectedId={selected}
                  onSelect={setSelected} ownSeatId={own} stopped={stopped} />
              </div>
            </TabsContent>
            <TabsContent value="list" className="min-h-0 flex-1 overflow-auto pt-0">
              <ChartList tree={tree} onSelect={setSelected} stopped={stopped} />
            </TabsContent>
          </Tabs>
          {position && <PositionPanel key={position.id} position={position} tree={tree} onClose={() => setSelected(null)} />}
        </div>
      )}
    </div>
  );
}
