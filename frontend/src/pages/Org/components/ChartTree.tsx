import type { ReactElement } from "react";
import { PositionCard } from "./PositionCard";
import type { Position } from "../../../types/org";
import { countBeneath, type Tree } from "../tree";

/**
 * The chart drawn top-down (index.css → .org-tree). Two levels open at first;
 * deeper branches collapse to a count the person can open.
 */
export function ChartTree(props: ChartTreeProps): ReactElement {
  return (
    <div className="org-tree min-w-max p-4">
      <ul>{props.tree.roots.map((p) => <Branch key={p.id} position={p} depth={0} {...props} />)}</ul>
    </div>
  );
}

function Branch(props: ChartTreeProps & { position: Position; depth: number }): ReactElement {
  const { position, depth, tree, expanded, onToggle, selectedId, onSelect, ownSeatId, stopped } = props;
  const below = tree.children.get(position.id) ?? [];
  const open = depth < 1 || expanded.has(position.id);
  return (
    <li>
      <PositionCard position={position} own={position.id === ownSeatId} selected={position.id === selectedId}
        stopped={stopped.has(position.id)}
        onSelect={() => onSelect(position.id)} />
      {below.length > 0 && (
        <button type="button" onClick={() => onToggle(position.id)} aria-expanded={open}
          className="mt-1 rounded-ds px-1.5 font-mono text-xs text-muted hover:text-fg">
          {open ? "− hide" : `+ ${countBeneath(tree, position.id)} below`}
        </button>
      )}
      {open && below.length > 0 && (
        <ul>{below.map((c) => <Branch key={c.id} {...props} position={c} depth={depth + 1} />)}</ul>
      )}
    </li>
  );
}

interface ChartTreeProps {
  tree: Tree;
  expanded: ReadonlySet<string>;
  onToggle: (id: string) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
  ownSeatId: string | null;
  /** Agent seats that are stopped. */
  stopped: ReadonlySet<string>;
}
