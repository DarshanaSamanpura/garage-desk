import type { ReactElement } from "react";
import type { Position } from "../../../types/org";
import type { Tree } from "../tree";

/** The chart as text — the list alternative to the drawing (§4). */
export function ChartList({ tree, onSelect, stopped }: ChartListProps): ReactElement {
  return (
    <ul className="space-y-1 p-4 text-sm">
      {tree.roots.map((p) => <Row key={p.id} position={p} tree={tree} onSelect={onSelect} stopped={stopped} />)}
    </ul>
  );
}

interface ChartListProps {
  tree: Tree;
  onSelect: (id: string) => void;
  /** Agent seats that are stopped. */
  stopped: ReadonlySet<string>;
}

function Row({ position, tree, onSelect, stopped }: ChartListProps & { position: Position }): ReactElement {
  const below = tree.children.get(position.id) ?? [];
  const who = position.seat_type === "agent"
    ? `agent (${position.layer})${stopped.has(position.id) ? ", stopped" : ""}`
    : position.vacant
      ? `vacant${position.items_go_to ? `, requests go to ${position.items_go_to.title}` : ""}`
      : position.holders.map((h) => h.email).join(", ");
  return (
    <li>
      <button type="button" onClick={() => onSelect(position.id)} className="text-left hover:underline">
        <span className="font-medium">{position.title}</span> <span className="text-muted">— {who}</span>
      </button>
      {below.length > 0 && (
        <ul className="ml-5 mt-1 space-y-1 border-l border-line pl-3">
          {below.map((c) => <Row key={c.id} position={c} tree={tree} onSelect={onSelect} stopped={stopped} />)}
        </ul>
      )}
    </li>
  );
}
