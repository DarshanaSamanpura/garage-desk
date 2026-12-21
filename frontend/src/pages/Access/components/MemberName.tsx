import type { ReactElement } from "react";
import { AgentIcon } from "../../../components/AgentIcon";
import type { Member } from "../../../types/authz";

/** A member as people know it: a position by its title, a person by email, an agent marked. */
export function MemberName({ member }: { member: Member }): ReactElement {
  if (member.kind === "position") {
    return <span className="text-fg">{member.title ?? "Untitled position"} <span className="text-muted">· position</span></span>;
  }
  if (member.kind === "agent") {
    return (
      <span className="inline-flex items-center gap-1 text-agent">
        <AgentIcon /> Agent{member.email && <span className="text-muted"> of {member.email}</span>}
      </span>
    );
  }
  return <span className="text-fg">{member.email ?? "Unknown person"}</span>;
}
