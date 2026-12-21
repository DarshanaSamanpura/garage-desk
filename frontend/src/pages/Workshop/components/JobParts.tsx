import type { ReactElement } from "react";
import { useJobParts } from "../hooks";
import { PART_WORDS } from "../words";
import { Refusal } from "../../../components/Refusal";
import { StatusChip } from "../../../components/StatusChip";
import { useCan } from "../../../lib/entitlements";
import { when } from "../../../lib/money";
import type { PartRequestStatus } from "../../../types/garage";

const SHOWN: PartRequestStatus[] = ["requested", "reserved", "on_order", "issued"];

/** The parts asked for on this job, by where each stands. */
export function JobParts({ jobId }: { jobId: string }): ReactElement {
  const allowed = useCan("part_request:list");
  if (!allowed) return <p className="text-sm text-muted">Your seat does not see part requests.</p>;
  return <div className="space-y-2">{SHOWN.map((s) => <Group key={s} jobId={jobId} status={s} />)}</div>;
}

function Group({ jobId, status }: { jobId: string; status: PartRequestStatus }): ReactElement | null {
  const list = useJobParts(jobId, status);
  if (list.error) return <Refusal error={list.error} />;
  if (!list.data || list.data.length === 0) return null;
  const [label, tone] = PART_WORDS[status];
  return (
    <ul className="divide-y divide-line text-sm" aria-label={label}>
      {list.data.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
          <span>{r.part ?? "Part"} <span className="font-mono text-muted">× {r.quantity}</span></span>
          <span className="flex items-center gap-2 text-xs text-muted">{when(r.requested_at)}<StatusChip tone={tone}>{label}</StatusChip></span>
        </li>
      ))}
    </ul>
  );
}
