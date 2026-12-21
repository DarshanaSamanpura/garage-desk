import { useState, type ReactElement } from "react";
import { LoadMore } from "../../../components/Page";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Input } from "../../../components/ui/Input";
import { Spinner } from "../../../components/ui/Spinner";
import { usePeopleToAppoint } from "../../../lib/directory";
import { cn } from "../../../lib/utils";

/**
 * Appoint a person to a position, chosen from the company's people — never a
 * pasted id. The list (`org_holder:find`) shows each person's email and the
 * positions they hold, not their groups; typing narrows it by email. Whether the
 * position is within the caller's reach is the server's to say. The appointed
 * person then acts in the seat and has its groups.
 */
export function AppointDialog(props: AppointDialogProps): ReactElement {
  const { open, onOpenChange, positionTitle, onAppoint, pending, error } = props;
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const search = usePeopleToAppoint(query);
  const people = search.items;

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="w-full max-w-md">
      <DialogHeader>
        <DialogTitle>Appoint to {positionTitle}</DialogTitle>
        <DialogDescription>Choose the person, or type part of their email. They must already have joined the company.</DialogDescription>
      </DialogHeader>
      <Input className="mt-3" value={query} onChange={(e) => { setQuery(e.target.value); setPicked(null); }}
        placeholder="Type part of an email" aria-label="Search people by email" />
      <div className="mt-2 max-h-56 overflow-y-auto border border-line">
        {search.query.isPending ? (
          <div className="p-3"><Spinner label="Searching" /></div>
        ) : search.query.error ? (
          <Refusal error={search.query.error} className="m-2" />
        ) : people.length === 0 ? (
          <p className="px-3 py-2 text-sm text-muted">{query.trim() ? "No one matches." : "No one has joined yet."}</p>
        ) : (
          <ul aria-label="People found">
            {people.map((p) => (
              <li key={p.id}>
                <button type="button" aria-pressed={picked === p.id} onClick={() => setPicked(p.id)}
                  className={cn("w-full px-3 py-2 text-left text-sm hover:bg-raised", picked === p.id && "bg-accent-dim")}>
                  {p.email}
                  <span className="block text-xs text-muted">
                    {p.positions.length ? p.positions.join(", ") : "No position yet"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="px-3"><LoadMore list={search} noun="people" /></div>
      </div>
      <Refusal error={error} className="mt-3" />
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button disabled={!picked || pending} onClick={() => picked && onAppoint(picked)}>Appoint</Button>
      </DialogFooter>
    </Dialog>
  );
}

interface AppointDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  positionTitle: string;
  onAppoint: (personId: string) => void;
  pending?: boolean;
  error?: unknown;
}
