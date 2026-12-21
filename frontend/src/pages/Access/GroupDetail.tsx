import { useState, type ReactElement } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { GroupCapabilities } from "./components/GroupCapabilities";
import { GroupDialog } from "./components/GroupDialog";
import { GroupMembers } from "./components/GroupMembers";
import { PageHeader } from "../../components/Page";
import { Restrictions } from "./components/Restrictions";
import { useDeleteGroup, useGroup, useUpdateGroup } from "./hooks";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";
import type { GroupDetail as Group } from "../../types/authz";

/** One group: what it may do, what it is kept from, and who holds it. */
export default function GroupDetail(): ReactElement {
  const { groupId = "" } = useParams();
  const group = useGroup(groupId);

  if (group.isPending) return <div className="p-4"><Spinner label="Loading the group" /></div>;
  if (group.error) {
    return (
      <div className="space-y-3 p-4">
        <Refusal error={group.error} />
        <Link to="/admin/groups" className="text-sm text-neutral hover:text-fg">Back to groups</Link>
      </div>
    );
  }
  return <GroupPage group={group.data} />;
}

function GroupPage({ group }: { group: Group }): ReactElement {
  const canRename = useCan("authz_group:update");
  const canDelete = useCan("authz_group:delete");
  const update = useUpdateGroup(group.id);
  const remove = useDeleteGroup(group.id);
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  return (
    <div>
      <PageHeader
        title={<><Link to="/admin/groups" className="text-muted hover:text-fg">Groups</Link> / {group.name}</>}
        intro={group.description}
        action={
          <div className="flex gap-2">
            {canRename && <Button size="sm" variant="outline" onClick={() => { update.reset(); setRenaming(true); }}>Rename</Button>}
            {canDelete && <Button size="sm" variant="ghost" onClick={() => { remove.reset(); setDeleting(true); }}>Delete</Button>}
          </div>
        }
      />
      <GroupCapabilities group={group} />
      <Restrictions
        title="Kept from"
        intro="Columns this group hides and the rows it limits to. Restrict before granting, so the group is never briefly open."
        scope="group"
        targetId={group.id}
        targetName={group.name}
        restrictions={group.restrictions}
      />
      <GroupMembers group={group} />
      <GroupDialog
        open={renaming}
        onOpenChange={setRenaming}
        title="Rename the group"
        confirm="Save"
        initial={{ name: group.name, description: group.description }}
        pending={update.isPending}
        error={update.error}
        onSubmit={(values) => update.mutate(values, { onSuccess: () => setRenaming(false) })}
      />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete ${group.name}?`}
        confirm="Delete the group"
        destructive
        pending={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate(undefined, { onSuccess: () => navigate("/admin/groups") })}
      >
        Its grants, memberships and restrictions go with it. Everyone who held it loses what it gave them.
        The audit trail keeps a full record.
      </ConfirmDialog>
    </div>
  );
}
