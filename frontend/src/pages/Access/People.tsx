import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import { MemberName } from "./components/MemberName";
import { Empty, LoadMore, PageHeader } from "../../components/Page";
import { usePrincipalSearch } from "./hooks";
import { Refusal } from "../../components/Refusal";
import { Input } from "../../components/ui/Input";
import { Spinner } from "../../components/ui/Spinner";

/**
 * Everyone in the company, people and positions, a page at a time with the total
 * (AUTHZ-FRONTEND.md §4, rule F12). Search narrows it: an email's start, or a word
 * of a position's title. Open one to see their groups and restrictions.
 */
export default function People(): ReactElement {
  const [query, setQuery] = useState("");
  const search = usePrincipalSearch(query, { browse: true });

  return (
    <div>
      <PageHeader
        title="People and positions"
        intro="Access belongs to positions: a person acting in a seat has that seat's groups only. Change who holds a group on the group's page."
      />
      <div className="space-y-3 px-4 py-3">
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search: an email's start, or a word of a title like Advisor"
          aria-label="Search people and positions"
          className="max-w-md"
        />
        {search.query.isPending ? (
          <Spinner label={query.trim() ? "Searching" : "Loading people and positions"} />
        ) : search.query.error ? (
          <Refusal error={search.query.error} />
        ) : search.items.length === 0 ? (
          <Empty>{query.trim() ? "No one matches." : "No people or positions yet."}</Empty>
        ) : (
          <>
            {search.total !== undefined && (
              <p className="text-sm text-muted">{query.trim() ? `${search.total} ${search.total === 1 ? "match" : "matches"}` : `${search.total} people and positions`}</p>
            )}
            <ul className="divide-y divide-line border-y border-line">
              {search.items.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <Link to={`/admin/people/${p.id}`} className="hover:underline">
                    <MemberName member={p} />
                  </Link>
                  <span className="text-muted">{p.groups.length ? p.groups.join(", ") : "No groups"}</span>
                </li>
              ))}
            </ul>
            <LoadMore list={search} noun={query.trim() ? "matches" : "people and positions"} />
          </>
        )}
      </div>
    </div>
  );
}
