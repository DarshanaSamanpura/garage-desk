// Laying out the process map as swimlanes: one lane per person answering for
// agents, each lane's agents left to right in the order work flows between them.

import { OUTSIDE, type MapEdge, type MapNode, type ProcessMap } from "../../types/process";

export interface Lane {
  owner: MapNode | null;
  agents: MapNode[];
}

/** Agents in the order event edges carry work; cycles fall back to title order. */
function flowOrder(agents: MapNode[], edges: MapEdge[]): MapNode[] {
  const ids = new Set(agents.map((a) => a.id));
  const incoming = new Map(agents.map((a) => [a.id, 0]));
  for (const e of edges) {
    if (e.kind === "event" && ids.has(e.from) && ids.has(e.to) && e.from !== e.to) {
      incoming.set(e.to, (incoming.get(e.to) ?? 0) + 1);
    }
  }
  const remaining = [...agents].sort((a, b) => a.title.localeCompare(b.title));
  const ordered: MapNode[] = [];
  let last: string | null = null;
  while (remaining.length) {
    const ready = remaining.filter((a) => (incoming.get(a.id) ?? 0) === 0);
    // Keep a chain together: the next step of the agent just placed comes first.
    const follows = ready.find((a) => edges.some((e) => e.kind === "event" && e.from === last && e.to === a.id));
    const next = follows ?? ready[0] ?? remaining[0];
    last = next.id;
    remaining.splice(remaining.indexOf(next), 1);
    ordered.push(next);
    for (const e of edges) {
      if (e.kind === "event" && e.from === next.id && ids.has(e.to)) incoming.set(e.to, (incoming.get(e.to) ?? 1) - 1);
    }
  }
  return ordered;
}

export function lanesOf(map: ProcessMap): Lane[] {
  const byId = new Map(map.nodes.map((n) => [n.id, n]));
  const agents = flowOrder(map.nodes.filter((n) => n.seat_type === "agent"), map.edges);
  const lanes = new Map<string, Lane>();
  for (const agent of agents) {
    const owner = agent.reports_to ? byId.get(agent.reports_to) ?? null : null;
    const key = owner?.id ?? "none";
    if (!lanes.has(key)) lanes.set(key, { owner, agents: [] });
    lanes.get(key)?.agents.push(agent);
  }
  return [...lanes.values()];
}

/** Every seat connected to `id` by events, upstream and downstream — its path. */
export function pathOf(map: ProcessMap, id: string): Set<string> {
  const path = new Set([id]);
  const walk = (start: string, forward: boolean): void => {
    const stack = [start];
    while (stack.length) {
      const at = stack.pop();
      for (const e of map.edges) {
        if (e.kind !== "event") continue;
        const [from, to] = forward ? [e.from, e.to] : [e.to, e.from];
        if (from === at && to !== OUTSIDE && !path.has(to)) {
          path.add(to);
          stack.push(to);
        }
      }
    }
  };
  walk(id, true);
  walk(id, false);
  return path;
}

export function titleOf(map: ProcessMap, id: string): string {
  return id === OUTSIDE ? "outside your part of the chart" : map.nodes.find((n) => n.id === id)?.title ?? id;
}

export function edgeWords(e: MapEdge): string {
  switch (e.kind) {
    case "event": return `wakes it on ${e.event}${e.label ? ` — ${e.label}` : ""}`;
    case "escalation": return `asks up: ${e.label}`;
    case "limit": return `limit on ${e.capability}: ${e.label}`;
    case "confirm": return `confirms ${e.capability}: ${e.label}`;
  }
}
