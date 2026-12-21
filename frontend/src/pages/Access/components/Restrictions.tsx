import { useState, type ReactElement } from "react";
import { Empty, Section } from "../../../components/Page";
import { RestrictionDialog } from "./RestrictionDialog";
import { useCreateRestriction, useDeleteRestriction } from "../hooks";
import { predicateSentence, resourceName } from "../words";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { useCan } from "../../../lib/entitlements";
import type { Restriction } from "../../../types/authz";

/**
 * What a group or a person is kept from: hidden columns and the one row
 * condition, per restriction, in words. Lifting one can be refused (say, when
 * you are restricted on that resource yourself) — the reason shows here.
 */
export function Restrictions(props: RestrictionsProps): ReactElement {
  const { title, intro, scope, targetId, targetName, restrictions } = props;
  const canCreate = useCan("authz_restriction:create");
  const canLift = useCan("authz_restriction:delete");
  const create = useCreateRestriction();
  const lift = useDeleteRestriction();
  const [adding, setAdding] = useState(false);

  return (
    <Section
      title={title}
      count={restrictions.length}
      action={canCreate && (
        <Button size="sm" variant="outline" onClick={() => { create.reset(); setAdding(true); }}>
          Add a restriction…
        </Button>
      )}
    >
      {intro && <p className="mb-2 text-sm text-muted">{intro}</p>}
      <Refusal error={lift.error} className="mb-2" onDismiss={() => lift.reset()} />
      {restrictions.length === 0 ? (
        <Empty>No restrictions.</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {restrictions.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
              <span>
                <span className="font-medium text-fg">{resourceName(r.resource)}</span>
                {r.denied_columns.length > 0 && (
                  <span className="text-muted"> — hidden: <span className="font-mono">{r.denied_columns.join(", ")}</span></span>
                )}
                {r.row_predicate && (
                  <span className="text-muted"> — only where <span className="font-mono">{predicateSentence(r.row_predicate)}</span></span>
                )}
              </span>
              {canLift && (
                <Button size="sm" variant="ghost" disabled={lift.isPending} onClick={() => lift.mutate(r.id)}
                  aria-label={`Lift the restriction on ${resourceName(r.resource)}`}>
                  Lift
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <RestrictionDialog
        open={adding}
        onOpenChange={setAdding}
        scope={scope}
        targetId={targetId}
        targetName={targetName}
        pending={create.isPending}
        error={create.error}
        onCreate={(body) => create.mutate(body, { onSuccess: () => setAdding(false) })}
      />
    </Section>
  );
}

interface RestrictionsProps {
  title: string;
  intro?: string;
  scope: "group" | "principal";
  targetId: string;
  targetName: string;
  restrictions: Restriction[];
}
