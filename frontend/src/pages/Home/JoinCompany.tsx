import type { ReactElement } from "react";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { useJoinInvitedCompany, useSendVerification } from "../../lib/verification";

/**
 * For a signed-in person who belongs to no company yet: staff join only by
 * invitation, after confirming their email (AGENT.md §10 → Tenancy: multi).
 */
export function JoinCompany(): ReactElement {
  const send = useSendVerification();
  const join = useJoinInvitedCompany();
  return (
    <section aria-labelledby="join-title" className="max-w-xl space-y-3 rounded-ds-lg border border-line bg-surface p-4">
      <h2 id="join-title" className="text-base font-semibold">You are not part of a garage company yet</h2>
      <p className="text-sm text-muted">
        If a company invited you, confirm your email: we send you a link, you open it, and you join.
        Then the company appoints you to a position.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={send.isPending} onClick={() => send.mutate()}>Email me a link</Button>
        <Button size="sm" variant="outline" disabled={join.isPending} onClick={() => join.mutate()}>
          I have confirmed — join now
        </Button>
      </div>
      {send.isSuccess && <p role="status" className="text-sm text-positive">Sent to {send.data.sent_to}. It works once, for 24 hours.</p>}
      <Refusal error={send.error} />
      <Refusal error={join.error} />
    </section>
  );
}
