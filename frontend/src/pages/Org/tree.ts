// The chart arrives flat; the tree is built here (VIRTUAL-EMPLOYEES-FRONTEND.md §5).

import type { Position } from "../../types/org";

export interface Tree {
  roots: Position[];
  children: ReadonlyMap<string, Position[]>;
  byId: ReadonlyMap<string, Position>;
}

/** People's positions first, then agents; each by title. */
function order(a: Position, b: Position): number {
  if (a.seat_type !== b.seat_type) return a.seat_type === "human" ? -1 : 1;
  return a.title.localeCompare(b.title);
}

export function buildTree(positions: Position[]): Tree {
  const byId = new Map(positions.map((p) => [p.id, p]));
  const children = new Map<string, Position[]>();
  const roots: Position[] = [];
  for (const p of positions) {
    if (p.reports_to && byId.has(p.reports_to)) {
      children.set(p.reports_to, [...(children.get(p.reports_to) ?? []), p]);
    } else {
      roots.push(p);
    }
  }
  for (const list of children.values()) list.sort(order);
  return { roots: roots.sort(order), children, byId };
}

/** How many positions sit anywhere beneath `id`. */
export function countBeneath(tree: Tree, id: string): number {
  const below = tree.children.get(id) ?? [];
  return below.reduce((n, p) => n + 1 + countBeneath(tree, p.id), 0);
}

/** Ids from the root down to `id`, so a found position can be shown expanded. */
export function pathTo(tree: Tree, id: string): string[] {
  const path: string[] = [];
  let current = tree.byId.get(id);
  while (current) {
    path.unshift(current.id);
    current = current.reports_to ? tree.byId.get(current.reports_to) : undefined;
  }
  return path;
}

/** A holder's initials from their email — there is no name directory to take names from. */
export function initials(email: string | null): string {
  return (email ?? "?").slice(0, 2).toUpperCase();
}
