import type { ReactElement } from "react";
import { cn } from "../../../lib/utils";
import type { RiskClass } from "../../../types/authz";
import { RISK_WORDS } from "../words";

const TONE: Record<RiskClass, string> = {
  read: "text-muted border-line",
  write: "text-neutral border-neutral",
  irreversible: "text-negative border-negative",
  external: "text-accent border-accent",
};

/** What a capability's risk means, in words, distinct for the two grave ones. */
export function RiskBadge({ risk, className }: { risk: RiskClass | null; className?: string }): ReactElement | null {
  if (!risk) return null;
  return (
    <span
      title={RISK_WORDS[risk]}
      className={cn("shrink-0 rounded-ds border px-1.5 font-mono text-xs leading-5", TONE[risk], className)}
    >
      {risk}
    </span>
  );
}
