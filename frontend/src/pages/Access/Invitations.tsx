import { useId, useState, type FormEvent, type ReactElement } from "react";
import { Empty, PageHeader, LoadMore } from "../../components/Page";
import { useInvitations, useInvite, useWithdrawInvitation } from "./hooks";
import { invitationState, shortDate } from "./words";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Label } from "../../components/ui/Label";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";
import type { Invitation } from "../../types/authz";

/**
 * Invitations (AGENT.md §10 → Tenancy: multi): staff join the company only by
 * invitation and only after confirming their email. Then appoint them to a
 * position on the chart.
 */
export default function Invitations(): ReactElement {
  const invitations = useInvitations();
  const canInvite = useCan("authz_invitation:create");
  const canWithdraw = useCan("authz_invitation:revoke");
  const withdraw = useWithdrawInvitation();

  return (
    <div>
      <PageHeader
        title="Invitations"
        intro="Staff join only by invitation and only after confirming their email. Then appoint them to a position on the chart."
      />
      <div className="space-y-4 px-4 py-3">
        {canInvite && <InviteForm />}
        <Refusal error={withdraw.error} onDismiss={() => withdraw.reset()} />
        {invitations.query.isPending ? (
          <Spinner label="Loading invitations" />
        ) : invitations.query.error ? (
          <Refusal error={invitations.query.error} />
        ) : invitations.items.length === 0 ? (
          <Empty>No invitations yet.</Empty>
        ) : (
          <>
            <InvitationTable
              invitations={invitations.items}
              onWithdraw={canWithdraw ? (id) => withdraw.mutate(id) : undefined}
              pending={withdraw.isPending}
            />
            <LoadMore list={invitations} noun="invitations" />
          </>
        )}
      </div>
    </div>
  );
}

function InviteForm(): ReactElement {
  const id = useId();
  const invite = useInvite();
  const [email, setEmail] = useState("");

  function submit(e: FormEvent): void {
    e.preventDefault();
    invite.mutate(email.trim(), { onSuccess: () => setEmail("") });
  }

  return (
    <form onSubmit={submit} className="max-w-md space-y-2">
      <Label htmlFor={id}>Email address</Label>
      <div className="flex gap-2">
        <Input id={id} type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
          placeholder="advisor.kandy@nissan.example" />
        <Button type="submit" disabled={invite.isPending || !email.trim()}>Invite</Button>
      </div>
      {invite.isSuccess && <p role="status" className="text-sm text-positive">Invited {invite.data.email}.</p>}
      <Refusal error={invite.error} />
    </form>
  );
}

function InvitationTable({ invitations, onWithdraw, pending }: InvitationTableProps): ReactElement {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-line text-left text-xs text-muted">
          <th scope="col" className="py-1.5 pr-3 font-medium">Email</th>
          <th scope="col" className="py-1.5 pr-3 font-medium">Where they are</th>
          <th scope="col" className="hidden py-1.5 pr-3 font-medium sm:table-cell">Expires</th>
          <th scope="col" className="py-1.5"><span className="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        {invitations.map((inv) => {
          const open = !inv.accepted_at && !inv.revoked_at;
          return (
            <tr key={inv.id} className="border-b border-line">
              <td className="py-2 pr-3 font-mono">{inv.email}</td>
              <td className="py-2 pr-3">{invitationState(inv)}</td>
              <td className="hidden py-2 pr-3 font-mono text-muted sm:table-cell">{shortDate(inv.expires_at)}</td>
              <td className="py-2 text-right">
                {open && onWithdraw && (
                  <Button size="sm" variant="ghost" disabled={pending} onClick={() => onWithdraw(inv.id)}
                    aria-label={`Withdraw the invitation to ${inv.email}`}>
                    Withdraw
                  </Button>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

interface InvitationTableProps {
  invitations: Invitation[];
  onWithdraw?: (id: string) => void;
  pending: boolean;
}
