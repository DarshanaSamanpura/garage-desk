import { useMemo, useState, type ReactElement } from "react";
import { AddMemberDialog } from "./AddMemberDialog";
import { MemberName } from "./MemberName";
import { Empty, Section } from "../../../components/Page";
import { useAddMember, useRemoveMember } from "../hooks";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { useCan } from "../../../lib/entitlements";
import type { GroupDetail } from "../../../types/authz";

/** Who holds the group: mostly positions, so access follows whoever is appointed. */
export function GroupMembers({ group }: { group: GroupDetail }): ReactElement {
  const canAdd = useCan("authz_member:add");
  const canRemove = useCan("authz_member:remove");
  const add = useAddMember(group.id);
  const remove = useRemoveMember(group.id);
  const [adding, setAdding] = useState(false);
  const existing = useMemo(() => new Set(group.members.map((m) => m.id)), [group.members]);

  return (
    <Section
      title="Held by"
      count={group.members.length}
      action={canAdd && (
        <Button size="sm" variant="outline" onClick={() => { add.reset(); setAdding(true); }}>Add a member…</Button>
      )}
    >
      <Refusal error={remove.error} className="mb-2" onDismiss={() => remove.reset()} />
      {group.members.length === 0 ? (
        <Empty>No one holds this group yet.</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {group.members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
              <MemberName member={m} />
              {canRemove && (
                <Button size="sm" variant="ghost" disabled={remove.isPending}
                  onClick={() => remove.mutate(m.id)}
                  aria-label={`Remove ${m.title ?? m.email ?? "member"} from ${group.name}`}>
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <AddMemberDialog
        open={adding}
        onOpenChange={setAdding}
        existing={existing}
        pending={add.isPending}
        error={add.error}
        onAdd={(id) => add.mutate(id, { onSuccess: () => setAdding(false) })}
      />
    </Section>
  );
}
