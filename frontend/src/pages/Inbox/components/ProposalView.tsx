import type { ReactElement } from "react";
import type { Proposal } from "../../../types/inbox";
import { label, time } from "../words";

/** The exact call the agent proposes, its arguments in plain labels. */
export function ProposalView({ proposal, title }: { proposal: Proposal; title: string }): ReactElement {
  return (
    <section aria-label={title} className="space-y-2 rounded-ds-lg border border-line bg-surface p-3">
      <h3 className="text-sm font-semibold">
        {title} <span className="font-mono text-accent">· version {proposal.version}</span>
      </h3>
      <p className="font-mono text-xs text-muted">{proposal.capability}</p>
      <Arguments args={proposal.arguments} />
      {proposal.reasons && (
        <div>
          <h4 className="text-xs font-semibold text-muted">Why the agent proposes it</h4>
          <p className="whitespace-pre-wrap text-sm">{proposal.reasons}</p>
        </div>
      )}
      {!proposal.executable && (
        <p className="text-sm text-accent">This cannot run from the inbox — take it over to do it yourself.</p>
      )}
    </section>
  );
}

function Arguments({ args }: { args: Record<string, unknown> }): ReactElement {
  const entries = Object.entries(args);
  if (entries.length === 0) return <p className="text-sm text-muted">No details.</p>;
  return (
    <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
      {entries.map(([key, value]) => (
        <div key={key} className="contents">
          <dt className="text-muted">{label(key)}</dt>
          <dd className="min-w-0 break-words"><Value value={value} /></dd>
        </div>
      ))}
    </dl>
  );
}

function Value({ value }: { value: unknown }): ReactElement {
  if (value === null || value === undefined) return <span className="text-muted">—</span>;
  if (typeof value === "number" || typeof value === "boolean") return <span className="font-mono tabular-nums">{String(value)}</span>;
  if (typeof value === "string") {
    return value.includes("\n")
      ? <pre className="whitespace-pre-wrap rounded-ds bg-raised p-2 font-sans text-sm">{value}</pre>
      : <span>{value}</span>;
  }
  return <pre className="overflow-x-auto rounded-ds bg-raised p-2 font-mono text-xs">{JSON.stringify(value, null, 2)}</pre>;
}

/** Earlier versions, behind a disclosure. */
export function EarlierVersions({ proposals, shown }: { proposals: Proposal[]; shown: number }): ReactElement | null {
  const earlier = proposals.filter((p) => p.version !== shown);
  if (earlier.length === 0) return null;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted">Other versions ({earlier.length})</summary>
      <ul className="mt-2 space-y-2">
        {earlier.map((p) => (
          <li key={p.version} className="rounded-ds border border-line p-2">
            <p className="font-mono text-xs text-muted">version {p.version} · {time(p.created_at)}</p>
            <Arguments args={p.arguments} />
          </li>
        ))}
      </ul>
    </details>
  );
}
