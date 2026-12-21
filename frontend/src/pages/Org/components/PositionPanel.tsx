import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import { AppointDialog } from "./AppointDialog";
import { ImportDialog } from "./ImportDialog";
import { PositionDialog } from "./PositionDialog";
import { AgentIcon } from "../../../components/AgentIcon";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { useCan } from "../../../lib/entitlements";
import { GARAGE_ZONE } from "../../../lib/garageTime";
import type { Position } from "../../../types/org";
import { useAppoint, useCreatePosition, useEndHolding, useRetirePosition, useUpdatePosition } from "../hooks";
import type { Tree } from "../tree";

type Open = "add" | "edit" | "appoint" | "import" | "retire" | null;

/**
 * The selected box: who holds it and since when, where it sits, and what the
 * person may change there — each action shown only with its capability and
 * offered, never predicted: the server says whether it is within reach (rule 1).
 */
export function PositionPanel({ position, tree, onClose }: PositionPanelProps): ReactElement {
  const canAppoint = useCan("org_holder:appoint");
  const canFind = useCan("org_holder:find");
  const canListTemplates = useCan("org_template:list");
  const canImport = useCan("org_template:import");
  const can = {
    create: useCan("org_position:create"),
    rename: useCan("org_position:rename"),
    move: useCan("org_position:move"),
    retire: useCan("org_position:retire"),
    end: useCan("org_holder:end"),
    agentPage: useCan("org_agent:read"),
    appoint: canAppoint && canFind,
    import: canListTemplates && canImport,
  };
  const [open, setOpen] = useState<Open>(null);
  const create = useCreatePosition();
  const update = useUpdatePosition(position.id);
  const retire = useRetirePosition(position.id);
  const appoint = useAppoint(position.id);
  const end = useEndHolding(position.id);

  const parent = position.reports_to ? tree.byId.get(position.reports_to) : undefined;
  const below = tree.children.get(position.id) ?? [];
  const agent = position.seat_type === "agent";
  const humanSeats = [...tree.byId.values()].filter((p) => p.seat_type === "human" && p.id !== position.id);
  const show = (which: Open, reset: () => void) => () => { reset(); setOpen(which); };

  return (
    <aside aria-label={`Position: ${position.title}`} className="w-full space-y-3 border-l border-line bg-surface p-3 text-sm md:w-80 md:shrink-0">
      <div className="flex items-start justify-between gap-2">
        <h2 className={agent ? "flex items-center gap-1 text-base font-semibold text-agent" : "text-base font-semibold"}>
          {agent && <AgentIcon />}{position.title}
        </h2>
        <Button size="sm" variant="ghost" onClick={onClose} aria-label="Close the panel">Close</Button>
      </div>
      {position.vacant ? (
        <p className="text-accent">Vacant.{position.items_go_to && ` Its requests go to ${position.items_go_to.title} until someone is appointed.`}</p>
      ) : !agent && (
        <ul aria-label="Held by" className="space-y-1">
          {position.holders.map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-2">
              <span>{h.email} <span className="text-muted">since {new Date(h.since).toLocaleDateString(undefined, { timeZone: GARAGE_ZONE })}</span></span>
              {can.end && (
                <Button size="sm" variant="ghost" disabled={end.isPending} onClick={() => end.mutate(h.id)}
                  aria-label={`End ${h.email}'s holding`}>End</Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <Refusal error={end.error} onDismiss={() => end.reset()} />
      {position.description && <p className="text-muted">{position.description}</p>}
      <dl className="space-y-1">
        <div><dt className="inline text-muted">Reports to </dt><dd className="inline">{parent?.title ?? "nobody — the top of the chart"}</dd></div>
        <div><dt className="inline text-muted">Directly below </dt><dd className="inline">{below.length ? below.map((b) => b.title).join(", ") : "nobody"}</dd></div>
        {position.template_ref && <div><dt className="inline text-muted">From template </dt><dd className="inline font-mono text-xs">{position.template_ref}</dd></div>}
      </dl>

      <div className="flex flex-wrap gap-2">
        {agent && can.agentPage && <Link to={`/agents/${position.id}`} className="text-neutral hover:text-fg">Open the agent seat</Link>}
        {!agent && can.appoint && <Button size="sm" onClick={show("appoint", appoint.reset)}>Appoint someone…</Button>}
        {!agent && (can.rename || can.move) && <Button size="sm" variant="outline" onClick={show("edit", update.reset)}>{can.move ? "Rename or move" : "Rename"}</Button>}
        {!agent && can.create && <Button size="sm" variant="outline" onClick={show("add", create.reset)}>Add a position beneath</Button>}
        {!agent && can.import && <Button size="sm" variant="outline" onClick={() => setOpen("import")}>Import a chart beneath…</Button>}
        {!agent && can.retire && <Button size="sm" variant="ghost" onClick={show("retire", retire.reset)}>Retire…</Button>}
      </div>

      {open === "add" && <PositionDialog open onOpenChange={(o) => setOpen(o ? "add" : null)}
        title={`New position beneath ${position.title}`} confirm="Add position" initialTitle=""
        pending={create.isPending} error={open === "add" ? create.error : null}
        onSubmit={({ title }) => create.mutate({ title, reports_to: position.id }, { onSuccess: () => setOpen(null) })} />}
      {open === "edit" && <PositionDialog open onOpenChange={(o) => setOpen(o ? "edit" : null)}
        title={`Change ${position.title}`} confirm="Save" initialTitle={position.title}
        reportsTo={position.reports_to} choices={can.move && position.reports_to ? humanSeats : undefined}
        pending={update.isPending} error={open === "edit" ? update.error : null}
        onSubmit={({ title, reportsTo }) => {
          const change: { title?: string; reports_to?: string } = {};
          if (title !== position.title) change.title = title;
          if (reportsTo && reportsTo !== position.reports_to) change.reports_to = reportsTo;
          if (Object.keys(change).length === 0) return setOpen(null);
          update.mutate(change, { onSuccess: () => setOpen(null) });
        }} />}
      {open === "appoint" && (
        <AppointDialog open onOpenChange={(o) => setOpen(o ? "appoint" : null)} positionTitle={position.title}
          pending={appoint.isPending} error={appoint.error}
          onAppoint={(id) => appoint.mutate(id, { onSuccess: () => setOpen(null) })} />
      )}
      {open === "import" && (
        <ImportDialog open onOpenChange={(o) => setOpen(o ? "import" : null)} attachTo={position} />
      )}
      <ConfirmDialog open={open === "retire"} onOpenChange={(o) => setOpen(o ? "retire" : null)}
        title={`Retire ${position.title}?`} confirm="Retire the position" destructive
        pending={retire.isPending} error={open === "retire" ? retire.error : null}
        onConfirm={() => retire.mutate(undefined, { onSuccess: onClose })}>
        It leaves the chart. This is refused while anything live sits beneath it or someone holds it.
      </ConfirmDialog>
    </aside>
  );
}

interface PositionPanelProps {
  position: Position;
  tree: Tree;
  onClose: () => void;
}
