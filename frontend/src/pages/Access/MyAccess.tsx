import { useMemo, type ReactElement } from "react";
import { PageHeader, Section } from "../../components/Page";
import { actionName, predicateSentence, resourceName, resourceOf } from "./words";
import { Refusal } from "../../components/Refusal";
import { Spinner } from "../../components/ui/Spinner";
import { useEntitlements, useHeldCapabilities } from "../../lib/entitlements";
import { useSeats } from "../../lib/seats";
import type { RowFilter } from "../../types/authz";

/** Capabilities that administer the company rather than work in it. */
const ADMIN_RESOURCES = /^(authz_|org_)/;

/**
 * What I may do and see, in sentences, per kind of record (AUTHZ-FRONTEND.md §4).
 * Acting in a seat, it is the seat's — said plainly. Administration is listed
 * apart. For everyone.
 */
export default function MyAccess(): ReactElement {
  const entitlements = useEntitlements();
  const held = useHeldCapabilities();
  const seats = useSeats();

  const byResource = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const key of held) {
      const resource = resourceOf(key);
      map.set(resource, [...(map.get(resource) ?? []), actionName(key)]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [held]);

  if (entitlements.isPending) return <div className="p-4"><Spinner label="Loading your access" /></div>;
  if (entitlements.error) return <div className="p-4"><Refusal error={entitlements.error} /></div>;

  const { seat_id, denied_columns, row_filters } = entitlements.data;
  const seat = seats.data?.seats.find((s) => s.id === seat_id);
  const work = byResource.filter(([r]) => !ADMIN_RESOURCES.test(r));
  const admin = byResource.filter(([r]) => ADMIN_RESOURCES.test(r));

  return (
    <div>
      <PageHeader
        title="My access"
        intro={seat
          ? <>You are acting as <span className="text-fg">{seat.title}</span>. What you can do and see comes from that position, not from you personally.</>
          : "What you can do and see."}
      />
      <Section title="What you can do" count={work.length}>
        {work.length === 0 ? (
          <p className="text-sm text-muted">Nothing yet — you hold no position, or your position grants nothing.</p>
        ) : (
          <ul className="space-y-2">
            {work.map(([resource, actions]) => (
              <li key={resource} className="text-sm">
                <span className="font-medium text-fg">{resourceName(resource)}:</span>{" "}
                <span className="text-fg">{actions.sort().join(", ")}.</span>
                {denied_columns[resource]?.length ? (
                  <span className="text-muted"> Hidden from you: {denied_columns[resource].join(", ")}.</span>
                ) : null}
                {row_filters[resource] && <RowsSentence filter={row_filters[resource]} />}
              </li>
            ))}
          </ul>
        )}
      </Section>
      {admin.length > 0 && (
        <Section title="Administration" count={admin.length}>
          <ul className="space-y-1 text-sm">
            {admin.map(([resource, actions]) => (
              <li key={resource}>
                <span className="font-medium">{resourceName(resource)}:</span> {actions.sort().join(", ")}.
              </li>
            ))}
          </ul>
        </Section>
      )}
      <p className="px-4 py-3 text-sm text-muted">
        Missing something you need? Ask your garage manager or your company administrator.
      </p>
    </div>
  );
}

/** Every `all_of` condition, and at least one `any_of` alternative (one group's conditions each). */
function RowsSentence({ filter }: { filter: RowFilter }): ReactElement | null {
  const all = filter.all_of.map(predicateSentence);
  const any = filter.any_of.map((alt) => alt.map(predicateSentence).join(" and "));
  if (all.length === 0 && any.length === 0) return null;
  const parts = [...all];
  if (any.length === 1) parts.push(any[0]);
  if (any.length > 1) parts.push(`one of: ${any.map((a) => `(${a})`).join(" or ")}`);
  return <span className="text-muted"> Only where {parts.join(" and ")}.</span>;
}
