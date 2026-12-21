import { useState, type ReactElement } from "react";
import { useImportTemplate, useTemplate, useTemplates } from "../hooks";
import { AgentIcon } from "../../../components/AgentIcon";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Spinner } from "../../../components/ui/Spinner";
import { useCan } from "../../../lib/entitlements";
import { cn } from "../../../lib/utils";

/**
 * Import a ready-made chart beneath a position: pick a template, preview its
 * positions and the groups it suggests (names to map to your own groups —
 * never grants), then import.
 */
export function ImportDialog({ open, onOpenChange, attachTo }: ImportDialogProps): ReactElement {
  const canRead = useCan("org_template:read");
  const templates = useTemplates(open);
  const [key, setKey] = useState<string | null>(null);
  const template = useTemplate(canRead ? key : null);
  const importing = useImportTemplate();

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="w-full max-w-2xl">
      <DialogHeader>
        <DialogTitle>Import a chart beneath {attachTo.title}</DialogTitle>
        <DialogDescription>Its positions are added beneath this one. Suggested groups are names only — grant access in Groups.</DialogDescription>
      </DialogHeader>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="max-h-72 overflow-y-auto border border-line">
          {templates.isPending ? <div className="p-3"><Spinner label="Loading templates" /></div>
            : templates.error ? <Refusal error={templates.error} className="m-2" />
            : (
              <ul aria-label="Templates">
                {(templates.data ?? []).map((t) => (
                  <li key={t.key}>
                    <button type="button" aria-pressed={key === t.key} onClick={() => setKey(t.key)}
                      className={cn("w-full px-3 py-2 text-left text-sm hover:bg-raised", key === t.key && "bg-accent-dim")}>
                      <span className="block font-medium">{t.name}</span>
                      <span className="block text-xs text-muted">{t.positions} positions · {t.agent_seats} agent seats</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
        </div>
        <div className="max-h-72 overflow-y-auto text-sm">
          {!key ? <p className="text-muted">Choose a template to preview it.</p>
            : !canRead ? <p className="text-muted">You may import it, but not preview it.</p>
            : template.isPending ? <Spinner label="Loading the template" />
            : template.error ? <Refusal error={template.error} />
            : (
              <ul aria-label="Positions in the template" className="space-y-1">
                {template.data.positions.map((p) => (
                  <li key={p.key}>
                    <span className={cn("inline-flex items-center gap-1", p.seat_type === "agent" && "text-agent")}>
                      {p.seat_type === "agent" && <AgentIcon />}{p.title}
                    </span>
                    {p.suggested_groups.length > 0 && (
                      <span className="block text-xs text-muted">Suggested groups: {p.suggested_groups.join(", ")}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
        </div>
      </div>
      <Refusal error={importing.error} className="mt-3" />
      {importing.isSuccess && (
        <p role="status" className="mt-3 text-sm text-positive">Imported {importing.data.created.length} positions.</p>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>{importing.isSuccess ? "Close" : "Cancel"}</Button>
        <Button disabled={!key || importing.isPending || importing.isSuccess}
          onClick={() => key && importing.mutate({ key, attach_to: attachTo.id })}>
          Import beneath {attachTo.title}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

interface ImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  attachTo: { id: string; title: string };
}
