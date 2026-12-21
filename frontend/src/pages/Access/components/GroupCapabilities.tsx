import { useMemo, useState, type ReactElement } from "react";
import { GrantDialog } from "./GrantDialog";
import { Empty, Section } from "../../../components/Page";
import { RiskBadge } from "./RiskBadge";
import { useCapabilities, useGrant, useRevoke } from "../hooks";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { useCan } from "../../../lib/entitlements";
import type { CapabilitySummary, GroupDetail } from "../../../types/authz";
import { plainDescription } from "../words";

/**
 * What the group may do. Risk and wording come from the catalog when the
 * administrator may read it (`authz_capability:list`); keys alone otherwise.
 * A capability that comes from a live pattern is revoked by removing the pattern.
 */
export function GroupCapabilities({ group }: { group: GroupDetail }): ReactElement {
  const canCatalog = useCan("authz_capability:list");
  const canGrant = useCan("authz_grant:add");
  const canRevoke = useCan("authz_grant:remove");
  const catalog = useCapabilities(canCatalog);
  const grant = useGrant(group.id);
  const revoke = useRevoke(group.id);
  const [granting, setGranting] = useState(false);
  const [filter, setFilter] = useState("");

  const byKey = useMemo(() => new Map((catalog.data ?? []).map((c) => [c.key, c])), [catalog.data]);
  const granted = useMemo(() => new Set(group.capabilities.map((c) => c.key)), [group.capabilities]);
  const shown = group.capabilities.filter((c) => !filter || c.key.includes(filter.trim().toLowerCase()));

  return (
    <Section
      title="May do"
      count={group.capabilities.length}
      action={canGrant && canCatalog && (
        <Button size="sm" variant="outline" onClick={() => { grant.reset(); setGranting(true); }}>Grant…</Button>
      )}
    >
      {group.patterns.length > 0 && (
        <ul className="mb-2 space-y-1">
          {group.patterns.map((p) => (
            <li key={p} className="flex items-center justify-between gap-3 text-sm">
              <span>
                Live pattern <span className="font-mono text-accent">{p}</span>
                <span className="text-muted"> — also covers capabilities added later</span>
              </span>
              {canRevoke && (
                <Button size="sm" variant="ghost" disabled={revoke.isPending} onClick={() => revoke.mutate(p)}>
                  Remove pattern
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {group.capabilities.length > 12 && (
        <Input className="mb-2 py-1" value={filter} onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by key" aria-label="Filter what this group may do" />
      )}
      <Refusal error={revoke.error} className="mb-2" onDismiss={() => revoke.reset()} />
      {group.capabilities.length === 0 ? (
        <Empty>This group grants nothing yet.</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {shown.map((c) => (
            <CapabilityRow key={c.key} capability={c} info={byKey.get(c.key)}
              onRevoke={canRevoke && !c.pattern ? () => revoke.mutate(c.key) : undefined}
              pending={revoke.isPending} />
          ))}
        </ul>
      )}
      <GrantDialog
        open={granting}
        onOpenChange={setGranting}
        catalog={catalog.data ?? []}
        granted={granted}
        pending={grant.isPending}
        error={grant.error}
        onGrant={(key) => grant.mutate(key, { onSuccess: () => setGranting(false) })}
      />
    </Section>
  );
}

function CapabilityRow({ capability, info, onRevoke, pending }: CapabilityRowProps): ReactElement {
  return (
    <li className="flex items-center justify-between gap-3 py-1.5 text-sm">
      <span className="min-w-0">
        <span className="block text-fg">{plainDescription(info?.description ?? capability.key)}</span>
        <span className="block font-mono text-xs text-muted">
          {capability.key}
          {capability.pattern && ` · from ${capability.pattern}`}
          {capability.retired && <span className="text-negative"> · retired — revoke it</span>}
        </span>
      </span>
      <span className="flex items-center gap-2">
        <RiskBadge risk={info?.risk_class ?? null} />
        {onRevoke && (
          <Button size="sm" variant="ghost" disabled={pending} onClick={onRevoke}
            aria-label={`Revoke ${capability.key}`}>
            Revoke
          </Button>
        )}
      </span>
    </li>
  );
}

interface CapabilityRowProps {
  capability: GroupDetail["capabilities"][number];
  info: CapabilitySummary | undefined;
  onRevoke?: () => void;
  pending: boolean;
}
