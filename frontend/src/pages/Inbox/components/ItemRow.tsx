import { useEffect, type ReactElement } from "react";
import { Link } from "react-router-dom";
import { AgentIcon } from "../../../components/AgentIcon";
import { useDecideItem } from "../../../lib/inbox";
import { cn } from "../../../lib/utils";
import type { DecisionResult, ItemSummary } from "../../../types/inbox";
import { KIND_WORDS, STATE_WORDS, dueWords, raisedWords } from "../words";

/** Approves one item at the version its row shows — what "approve selected" calls. */
export type RowApprover = () => Promise<DecisionResult>;

/**
 * One request in the list. A row that proposes something can be ticked; it
 * then registers an approver for the version it shows (v{version}), so
 * approving several is still one decision per item at the version on screen.
 */
export function ItemRow(props: ItemRowProps): ReactElement {
  const { item, selected, ticked, onTick, register, acting, canDecide } = props;
  const { mutateAsync: decide } = useDecideItem(item.id);
  const version = item.version;
  const tickable = canDecide && item.state === "open" && version !== null;

  useEffect(() => {
    if (!tickable || version === null) return;
    register(item.id, () => decide({ decision: "approve", version }));
    return () => register(item.id, null);
  }, [tickable, version, item.id, register, decide]);

  const due = dueWords(item.deadline);
  const covering = acting !== null && item.addressed_to_id !== acting;
  return (
    <li className={cn("flex gap-2 border-b border-line px-3 py-2", selected ? "border-l-2 border-l-accent bg-accent-dim" : "hover:bg-raised")}>
      {tickable ? (
        <input
          type="checkbox"
          checked={ticked}
          onChange={(e) => onTick(item.id, e.target.checked)}
          aria-label={`Select ${item.title}, version ${version}`}
          className="mt-1 h-4 w-4 shrink-0 accent-accent"
        />
      ) : (
        <span className="w-4 shrink-0" aria-hidden />
      )}
      <Link to={`/inbox/${item.id}`} className="min-w-0 flex-1" aria-current={selected ? "true" : undefined}>
        <span className="flex items-center justify-between gap-2 text-xs">
          <span className={cn("flex min-w-0 items-center gap-1 truncate", item.raised_by_seat ? "text-agent" : "text-muted")}>
            {item.raised_by_seat ? <><AgentIcon /> {item.raised_by_seat} · AI</> : "Garage Desk"}
          </span>
          <span className={cn("shrink-0 font-mono", item.state !== "open" ? "text-muted" : due.overdue ? "text-negative" : "text-muted")}>
            {item.state === "open" ? due.text : STATE_WORDS[item.state]}
          </span>
        </span>
        <span className="block truncate text-sm font-medium text-fg">{item.title}</span>
        <span className="block text-xs text-muted">
          {KIND_WORDS[item.kind]}{raisedWords(item.times_raised)}
          {version !== null && <span className="font-mono"> · v{version}</span>}
          {covering && <> · for {item.addressed_to} (vacant)</>}
        </span>
      </Link>
    </li>
  );
}

interface ItemRowProps {
  item: ItemSummary;
  selected: boolean;
  ticked: boolean;
  onTick: (id: string, ticked: boolean) => void;
  register: (id: string, approve: RowApprover | null) => void;
  /** The seat acted in; an item addressed elsewhere is one covered for a vacancy. */
  acting: string | null;
  canDecide: boolean;
}
