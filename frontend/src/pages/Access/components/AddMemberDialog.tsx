import { useState, type ReactElement } from "react";
import { MemberName } from "./MemberName";
import { usePrincipalSearch } from "../hooks";
import { LoadMore } from "../../../components/Page";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Input } from "../../../components/ui/Input";
import { Spinner } from "../../../components/ui/Spinner";
import { cn } from "../../../lib/utils";

/**
 * Add a member by searching — an email's start or a word of a position's title,
 * never a pasted id (rule 5). Positions are the usual member: whoever is
 * appointed then has the group.
 */
export function AddMemberDialog(props: AddMemberDialogProps): ReactElement {
  const { open, onOpenChange, existing, onAdd, pending, error } = props;
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const search = usePrincipalSearch(query);
  const results = search.items.filter((p) => !existing.has(p.id));

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="w-full max-w-lg">
      <DialogHeader>
        <DialogTitle>Add a member</DialogTitle>
        <DialogDescription>
          Search a position (a word of its title, like “Mechanic”) or a person by email.
        </DialogDescription>
      </DialogHeader>
      <Input
        className="mt-3"
        value={query}
        onChange={(e) => { setQuery(e.target.value); setPicked(null); }}
        placeholder="Mechanic, or advisor.colombo@"
        aria-label="Search positions and people"
      />
      <div className="mt-2 max-h-64 overflow-y-auto border border-line">
        {!query.trim() ? (
          <p className="px-3 py-2 text-sm text-muted">Type to search.</p>
        ) : search.query.isPending ? (
          <div className="p-3"><Spinner label="Searching" /></div>
        ) : search.query.error ? (
          <Refusal error={search.query.error} className="m-2" />
        ) : results.length === 0 ? (
          <p className="px-3 py-2 text-sm text-muted">No one to add matches.</p>
        ) : (
          <ul aria-label="Matches">
            {results.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={picked === p.id}
                  onClick={() => setPicked(p.id)}
                  className={cn("w-full px-3 py-2 text-left text-sm hover:bg-raised", picked === p.id && "bg-accent-dim")}
                >
                  <MemberName member={p} />
                  {p.groups.length > 0 && <span className="block text-xs text-muted">In {p.groups.join(", ")}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
        {query.trim() && <div className="px-3"><LoadMore list={search} noun="matches" /></div>}
      </div>
      <Refusal error={error} className="mt-3" />
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button disabled={!picked || pending} onClick={() => picked && onAdd(picked)}>Add</Button>
      </DialogFooter>
    </Dialog>
  );
}

interface AddMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existing: ReadonlySet<string>;
  onAdd: (memberId: string) => void;
  pending?: boolean;
  error?: unknown;
}
