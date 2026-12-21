import { useId, useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import { useCustomerSearch } from "./api";
import { Refusal } from "../Refusal";
import { Input } from "../ui/Input";
import { Spinner } from "../ui/Spinner";
import { useCan } from "../../lib/entitlements";

/** Find a customer by name, phone or plate (`customer:list`). */
export function SearchBox(): ReactElement | null {
  const allowed = useCan("customer:list");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const resultsId = useId();
  const search = useCustomerSearch(query, allowed);
  if (!allowed) return null;
  const showing = open && query.trim().length > 0;

  return (
    <div
      className="relative w-full max-w-xs"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <Input
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        placeholder="Search name, phone or plate"
        aria-label="Search customers by name, phone or plate"
        aria-controls={showing ? resultsId : undefined}
        className="py-1"
      />
      {showing && (
        <div
          id={resultsId}
          className="absolute z-50 mt-1 w-full rounded-ds-lg border border-line bg-surface shadow-lg"
        >
          {search.isPending && search.fetchStatus !== "idle" ? (
            <div className="p-3"><Spinner label="Searching" /></div>
          ) : search.error ? (
            <Refusal error={search.error} className="m-2" />
          ) : search.data && search.data.length > 0 ? (
            <ul aria-label="Customers found">
              {search.data.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/customers/${c.id}`}
                    onClick={() => setOpen(false)}
                    className="flex justify-between gap-3 px-3 py-2 text-sm hover:bg-raised focus-visible:bg-raised focus-visible:outline-none"
                  >
                    <span className="text-fg truncate">{c.name}</span>
                    {c.phone && <span className="font-mono text-muted">{c.phone}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          ) : search.data ? (
            <p className="p-3 text-sm text-muted">No customer matches “{query.trim()}”.</p>
          ) : null}
        </div>
      )}
    </div>
  );
}
