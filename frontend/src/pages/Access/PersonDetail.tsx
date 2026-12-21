import type { ReactElement } from "react";
import { Link, useParams } from "react-router-dom";
import { MemberName } from "./components/MemberName";
import { Empty, PageHeader, Section } from "../../components/Page";
import { Restrictions } from "./components/Restrictions";
import { usePrincipal } from "./hooks";
import { Refusal } from "../../components/Refusal";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";

/**
 * A person or position: the groups they hold (changed on each group's page)
 * and their own restrictions, which only ever narrow — this is how one
 * garage's seats are kept to that garage.
 */
export default function PersonDetail(): ReactElement {
  const { principalId = "" } = useParams();
  const person = usePrincipal(principalId);
  const canReadGroups = useCan("authz_group:read");

  if (person.isPending) return <div className="p-4"><Spinner label="Loading" /></div>;
  if (person.error) {
    return (
      <div className="space-y-3 p-4">
        <Refusal error={person.error} />
        <Link to="/admin/people" className="text-sm text-neutral hover:text-fg">Back to people</Link>
      </div>
    );
  }
  const p = person.data;
  const name = p.title ?? p.email ?? "this member";
  return (
    <div>
      <PageHeader title={<><Link to="/admin/people" className="text-muted hover:text-fg">People</Link> / <MemberName member={p} /></>} />
      <Section title="Groups" count={p.groups.length}>
        {p.groups.length === 0 ? (
          <Empty>No groups.</Empty>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {p.groups.map((g) => (
              <li key={g.id}>
                {canReadGroups ? (
                  <Link to={`/admin/groups/${g.id}`} className="rounded-ds border border-line px-2 py-0.5 text-sm text-neutral hover:text-fg">{g.name}</Link>
                ) : (
                  <span className="rounded-ds border border-line px-2 py-0.5 text-sm">{g.name}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Restrictions
        title="Their own restrictions"
        intro="These only narrow what their groups give, e.g. a garage seat limited to garage colombo."
        scope="principal"
        targetId={p.id}
        targetName={name}
        restrictions={p.restrictions}
      />
    </div>
  );
}
