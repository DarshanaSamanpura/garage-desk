import type { ReactElement } from "react";
import { cn } from "../lib/utils";

export type Tone = "attention" | "good" | "bad" | "info" | "quiet";

const TONES: Record<Tone, string> = {
  attention: "border-accent text-accent",
  good: "border-positive text-positive",
  bad: "border-negative text-negative",
  info: "border-neutral text-neutral",
  quiet: "border-line text-muted",
};

/** A record's state in words — amber only for "needs attention" (AGENT.md §8). */
export function StatusChip({ children, tone = "quiet", className }: { children: string; tone?: Tone; className?: string }): ReactElement {
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-ds border px-1.5 text-xs leading-5", TONES[tone], className)}>
      {children}
    </span>
  );
}
