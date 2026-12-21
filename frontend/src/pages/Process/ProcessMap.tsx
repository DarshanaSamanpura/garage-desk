import { useMemo, useState, type ReactElement } from "react";
import { useBottlenecks, useProcessMap, waitingWords } from "./hooks";
import { edgeWords, lanesOf, pathOf, titleOf } from "./lanes";
import { AgentIcon } from "../../components/AgentIcon";
import { Empty, PageHeader, Section } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";
import { cn } from "../../lib/utils";
import type { Bottlenecks, MapNode, ProcessMap as Map } from "../../types/process";

/**
 * How work moves (AGENT.md §3; VIRTUAL-EMPLOYEES-FRONTEND.md §4), computed from
 * what actually runs: one lane per person answering for agents, each lane's
 * agents in the order work flows. Limits, confirmations and asking up are
 * badges on the card; selecting a card highlights its path. Every connection is
 * also in the table below (C14).
 */
export default function ProcessMap(): ReactElement {
  const map = useProcessMap();
  const canLoad = useCan("org_process:read_bottlenecks");
  const load = useBottlenecks(canLoad);
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div>
      <PageHeader title="How work moves" intro="What wakes each agent, what it passes on, and when it asks a person — from what actually runs. Select an agent to follow its path." />
      {map.isPending ? <div className="p-4"><Spinner label="Loading the map" /></div>
        : map.error ? <Refusal error={map.error} className="m-4" />
        : <MapBody map={map.data} load={load.data} selected={selected} onSelect={setSelected} />}
    </div>
  );
}

function MapBody({ map, load, selected, onSelect }: { map: Map; load: Bottlenecks | undefined;
  selected: string | null; onSelect: (id: string | null) => void }): ReactElement {
  const lanes = useMemo(() => lanesOf(map), [map]);
  const path = useMemo(() => (selected ? pathOf(map, selected) : null), [map, selected]);
  const node = selected ? map.nodes.find((n) => n.id === selected) : undefined;

  if (lanes.length === 0) return <Empty>No agents in your part of the chart.</Empty>;
  return (
    <>
      <div className="space-y-2 overflow-x-auto p-4">
        {lanes.map((lane) => (
          <section key={lane.owner?.id ?? "none"} aria-label={`Lane: ${lane.owner?.title ?? "No owner"}`}
            className="flex min-w-max items-stretch gap-3 rounded-ds-lg border border-line bg-surface p-2">
            <div className="w-40 shrink-0 border-r border-line pr-2 text-sm">
              <p className="font-medium">{lane.owner?.title ?? "No owner"}</p>
              {lane.owner?.vacant && <p className="text-xs text-accent">Vacant</p>}
            </div>
            {lane.agents.map((a, i) => (
              <div key={a.id} className="flex items-center gap-3">
                {i > 0 && <span aria-hidden className="text-muted">→</span>}
                <AgentCard map={map} node={a} load={load} dim={!!path && !path.has(a.id)}
                  selected={a.id === selected} onSelect={() => onSelect(a.id === selected ? null : a.id)} />
              </div>
            ))}
          </section>
        ))}
      </div>
      {node && <Detail map={map} node={node} />}
      <Connections map={map} />
    </>
  );
}

function AgentCard({ map, node, load, dim, selected, onSelect }: { map: Map; node: MapNode; load: Bottlenecks | undefined;
  dim: boolean; selected: boolean; onSelect: () => void }): ReactElement {
  const system = node.layer === "system";
  const badges = map.edges.filter((e) => e.from === node.id && e.kind !== "event");
  const waiting = load?.piles.filter((p) => p.seat === node.title) ?? [];
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected}
      className={cn("w-56 rounded-ds-lg border p-2 text-left text-sm transition-opacity",
        system ? "border-system bg-system-dim" : "border-agent bg-agent-dim",
        selected && "outline outline-2 outline-accent", dim && "opacity-40")}>
      <span className={cn("flex items-center gap-1 font-medium", system ? "text-system" : "text-agent")}>
        <AgentIcon /> {node.title}
      </span>
      {badges.map((e, i) => (
        <span key={i} className="mt-1 block rounded-ds border border-line px-1.5 text-xs text-fg">
          {e.kind === "limit" ? "Limit" : e.kind === "confirm" ? "Asks first" : "Goes up"}: {e.label}
        </span>
      ))}
      {waiting.map((p) => (
        <span key={p.pile} className={cn("mt-1 block font-mono text-xs", p.stuck ? "text-negative" : "text-muted")}>
          {p.pile}: {waitingWords(p.waiting, p.more)} waiting{p.stuck ? `, ${p.stuck} stuck` : ""}
        </span>
      ))}
    </button>
  );
}

function Detail({ map, node }: { map: Map; node: MapNode }): ReactElement {
  const wakes = map.edges.filter((e) => e.kind === "event" && e.to === node.id);
  const passes = map.edges.filter((e) => e.kind === "event" && e.from === node.id);
  const up = map.edges.filter((e) => e.from === node.id && e.kind !== "event");
  return (
    <Section title={node.title} className="border-t">
      <dl className="grid gap-2 text-sm md:grid-cols-3">
        <div><dt className="text-xs text-muted">What wakes it</dt>
          <dd>{wakes.length ? wakes.map((e, i) => <p key={i}>{titleOf(map, e.from)} — {edgeWords(e)}</p>) : "Nothing; it works when asked or scheduled."}</dd></div>
        <div><dt className="text-xs text-muted">What it wakes</dt>
          <dd>{passes.length ? passes.map((e, i) => <p key={i}>{titleOf(map, e.to)}</p>) : "Nothing directly."}</dd></div>
        <div><dt className="text-xs text-muted">When it goes to a person</dt>
          <dd>{up.length ? up.map((e, i) => <p key={i}>{titleOf(map, e.to)} — {edgeWords(e)}</p>) : "Never by rule; irreversible actions always ask."}</dd></div>
      </dl>
    </Section>
  );
}

function Connections({ map }: { map: Map }): ReactElement {
  return (
    <Section title="Every connection" count={map.edges.length}>
      <table className="w-full text-sm">
        <caption className="sr-only">Every connection on the map, as text</caption>
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th scope="col" className="py-1.5 pr-3 font-medium">From</th>
            <th scope="col" className="py-1.5 pr-3 font-medium">To</th>
            <th scope="col" className="py-1.5 font-medium">How</th>
          </tr>
        </thead>
        <tbody>
          {map.edges.map((e, i) => (
            <tr key={i} className="border-b border-line">
              <td className="py-1.5 pr-3">{titleOf(map, e.from)}</td>
              <td className="py-1.5 pr-3">{titleOf(map, e.to)}</td>
              <td className="py-1.5">{edgeWords(e)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}
