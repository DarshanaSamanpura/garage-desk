import { useState, type ReactElement } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Empty, LoadMore, PageHeader } from "../../components/Page";
import { GroupDialog } from "./components/GroupDialog";
import { useCreateGroup, useGroups } from "./hooks";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";
import type { GroupSummary } from "../../types/authz";

/** Groups: what each kind of staff may do (AGENT.md §10 → Roles and groups). */
export default function Groups(): ReactElement {
  const groups = useGroups();
  const canCreate = useCan("authz_group:create");
  const [creating, setCreating] = useState(false);
  const create = useCreateGroup();
  const navigate = useNavigate();

  return (
    <div>
      <PageHeader
        title="Groups"
        intro="A group is what a kind of staff may do and see. Positions hold groups, so whoever is appointed gets them and loses them on leaving."
        action={canCreate && <Button size="sm" onClick={() => { create.reset(); setCreating(true); }}>New group</Button>}
      />
      <div className="px-4 py-3">
        {groups.query.isPending ? (
          <Spinner label="Loading groups" />
        ) : groups.query.error ? (
          <Refusal error={groups.query.error} />
        ) : groups.items.length === 0 ? (
          <Empty>No groups yet.</Empty>
        ) : (
          <>
            <GroupTable groups={groups.items} />
            <LoadMore list={groups} noun="groups" />
          </>
        )}
      </div>
      <GroupDialog
        open={creating}
        onOpenChange={setCreating}
        title="New group"
        confirm="Create group"
        pending={create.isPending}
        error={create.error}
        onSubmit={(values) =>
          create.mutate(values, {
            onSuccess: (group) => {
              setCreating(false);
              navigate(`/admin/groups/${group.id}`);
            },
          })
        }
      />
    </div>
  );
}

function GroupTable({ groups }: { groups: GroupSummary[] }): ReactElement {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-line text-left text-xs text-muted">
          <th scope="col" className="py-1.5 pr-3 font-medium">Group</th>
          <th scope="col" className="hidden py-1.5 pr-3 font-medium md:table-cell">What it is for</th>
          <th scope="col" className="py-1.5 pr-3 text-right font-medium">Members</th>
          <th scope="col" className="py-1.5 text-right font-medium">May do</th>
        </tr>
      </thead>
      <tbody>
        {groups.map((g) => (
          <tr key={g.id} className="border-b border-line hover:bg-raised">
            <td className="py-2 pr-3">
              <Link to={`/admin/groups/${g.id}`} className="font-medium text-neutral hover:text-fg">{g.name}</Link>
            </td>
            <td className="hidden py-2 pr-3 text-muted md:table-cell">{g.description}</td>
            <td className="py-2 pr-3 text-right font-mono tabular-nums">{g.members}</td>
            <td className="py-2 text-right font-mono tabular-nums">
              {g.patterns.includes("*") ? "everything" : g.capabilities.length}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
