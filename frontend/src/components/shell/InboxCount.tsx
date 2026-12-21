import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import { useCan } from "../../lib/entitlements";
import { useInbox } from "../../lib/inbox";

/** The inbox with how many requests wait on this seat (`inbox:list`). */
export function InboxCount(): ReactElement | null {
  const allowed = useCan("inbox:list");
  if (!allowed) return null;
  return <Count />;
}

function Count(): ReactElement {
  const inbox = useInbox("open");
  // The total, not the length of the first page: more than one page may be waiting.
  const waiting = inbox.total ?? inbox.items.length;
  return (
    <Link
      to="/inbox"
      aria-label={waiting ? `Inbox, ${waiting} waiting` : "Inbox"}
      className="inline-flex items-center gap-1.5 rounded-ds px-2 py-1 text-sm text-fg hover:bg-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
    >
      Inbox
      {waiting > 0 && (
        <span className="rounded-ds bg-accent px-1.5 font-mono text-xs font-semibold text-accent-fg tabular-nums">
          {waiting}
        </span>
      )}
    </Link>
  );
}
