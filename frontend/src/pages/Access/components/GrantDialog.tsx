import { useMemo, useState, type ReactElement } from "react";
import { RiskBadge } from "./RiskBadge";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Input } from "../../../components/ui/Input";
import { useHeldCapabilities } from "../../../lib/entitlements";
import { cn } from "../../../lib/utils";
import type { CapabilitySummary } from "../../../types/authz";
import { RISK_WORDS, isGrave, plainDescription } from "../words";

/**
 * Pick one capability to grant. Capabilities you do not hold are marked — for
 * information only: the server decides, and its reason shows here (rule 2).
 * An irreversible or external one says so on the button (C8).
 */
export function GrantDialog(props: GrantDialogProps): ReactElement {
  const { open, onOpenChange, catalog, granted, onGrant, pending, error } = props;
  const held = useHeldCapabilities();
  const [filter, setFilter] = useState("");
  const [picked, setPicked] = useState<CapabilitySummary | null>(null);

  const offered = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return catalog
      .filter((c) => !c.retired && !granted.has(c.key))
      .filter((c) => !f || c.key.includes(f) || (c.description ?? "").toLowerCase().includes(f))
      .slice(0, 60);
  }, [catalog, granted, filter]);

  const risk = picked?.risk_class;
  const grave = isGrave(risk);
  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="w-full max-w-xl">
      <DialogHeader>
        <DialogTitle>Grant a capability</DialogTitle>
        <DialogDescription>Everyone holding this group can then do it.</DialogDescription>
      </DialogHeader>
      <Input
        className="mt-3"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Filter, e.g. invoice or refund"
        aria-label="Filter capabilities"
      />
      <ul aria-label="Capabilities to grant" className="mt-2 max-h-72 overflow-y-auto border border-line">
        {offered.map((c) => (
          <li key={c.key}>
            <button
              type="button"
              aria-pressed={picked?.key === c.key}
              onClick={() => setPicked(c)}
              className={cn(
                "flex w-full items-start justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-raised",
                picked?.key === c.key && "bg-accent-dim",
              )}
            >
              <span className="min-w-0">
                <span className="block text-fg">{plainDescription(c.description ?? c.key)}</span>
                <span className="block font-mono text-xs text-muted">
                  {c.key}
                  {!held.has(c.key) && " · you do not hold this"}
                </span>
              </span>
              <RiskBadge risk={c.risk_class} />
            </button>
          </li>
        ))}
        {offered.length === 0 && <li className="px-3 py-2 text-sm text-muted">Nothing matches.</li>}
      </ul>
      {picked && grave && (
        <p className="mt-2 text-sm text-accent">
          {picked.key} {RISK_WORDS[risk]}. Anyone in this group may do it.
        </p>
      )}
      <Refusal error={error} className="mt-3" />
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button
          disabled={!picked || pending}
          variant={grave ? "destructive" : "primary"}
          onClick={() => picked && onGrant(picked.key)}
        >
          {grave ? `Grant — it ${RISK_WORDS[risk]}` : "Grant"}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

interface GrantDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  catalog: CapabilitySummary[];
  granted: ReadonlySet<string>;
  onGrant: (capability: string) => void;
  pending?: boolean;
  error?: unknown;
}
