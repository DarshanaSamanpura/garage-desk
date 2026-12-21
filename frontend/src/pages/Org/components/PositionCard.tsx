import type { ReactElement } from "react";
import { AgentIcon } from "../../../components/AgentIcon";
import { cn } from "../../../lib/utils";
import type { Position } from "../../../types/org";
import { initials } from "../tree";

/**
 * One box on the chart. People's positions show their holder's initials and
 * email; agent seats are smaller, with the agent icon — teal for business
 * agents, violet for system agents (C9, rule 9); a vacancy is dashed and says
 * where its requests go (C10). The person's own seat is marked.
 */
export function PositionCard({ position, own, selected, stopped = false, onSelect }: PositionCardProps): ReactElement {
  const agent = position.seat_type === "agent";
  const system = position.layer === "system";
  const holder = position.holders[0];
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      data-position-id={position.id}
      className={cn(
        "rounded-ds-lg border bg-surface px-3 py-2 text-left text-sm transition-colors hover:border-line-strong",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
        agent ? "w-40" : "w-48",
        position.vacant ? "border-dashed border-accent" : selected ? "border-accent" : "border-line",
        selected && "bg-accent-dim",
        agent && (system ? "border-system bg-system-dim" : "border-agent bg-agent-dim"),
      )}
    >
      {agent ? (
        <span className={cn("flex items-center gap-1 font-medium", system ? "text-system" : "text-agent")}>
          <AgentIcon />
          <span className="truncate">{position.title}</span>
        </span>
      ) : (
        <span className="block truncate font-medium text-fg">{position.title}</span>
      )}
      {agent ? (
        <span className="block text-xs text-muted">
          AI · {system ? "system" : "business"}{stopped && <span className="text-negative"> · Stopped</span>}
        </span>
      ) : position.vacant ? (
        <span className="block text-xs text-accent">
          Vacant{position.items_go_to && <> · requests go to {position.items_go_to.title}</>}
        </span>
      ) : (
        <span className="mt-1 flex items-center gap-2 text-xs text-muted">
          <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-raised font-mono text-fg">
            {initials(holder?.email ?? null)}
          </span>
          <span className="truncate">
            {holder?.email}
            {position.holders.length > 1 && ` +${position.holders.length - 1}`}
          </span>
        </span>
      )}
      {own && <span className="mt-1 block font-mono text-xs text-accent">you</span>}
    </button>
  );
}

interface PositionCardProps {
  position: Position;
  own: boolean;
  selected: boolean;
  /** A stopped agent seat is marked (Decision 101). */
  stopped?: boolean;
  onSelect: () => void;
}
