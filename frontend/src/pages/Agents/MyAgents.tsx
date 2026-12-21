import { useId, useState, type FormEvent, type ReactElement } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCapabilityWords, useCreateAgentSeat } from "./hooks";
import { AgentIcon } from "../../components/AgentIcon";
import { Empty, PageHeader, LoadMore } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { RuleText } from "../../components/RuleText";
import { useMyAgents } from "../../components/shell/api";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/Dialog";
import { Input } from "../../components/ui/Input";
import { Label } from "../../components/ui/Label";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";
import { useSetupAssistant } from "../../lib/setup";
import { cn } from "../../lib/utils";
import type { AgentSeat } from "../../types/org";

/**
 * The agents working beneath the person's seat (AGENT.md §3): what each may do
 * and its limits as sentences. A new one gets a name, then the setup
 * conversation — or the seat page when no assistant is installed.
 */
export default function MyAgents(): ReactElement {
  const agents = useMyAgents();
  const canCreate = useCan("org_agent:create");
  const [creating, setCreating] = useState(false);

  return (
    <div>
      <PageHeader
        title="My agents"
        intro="Agents beneath your seat. Each does only what you give it, within its limits; what it may not settle alone comes to your inbox."
        action={canCreate && <Button size="sm" onClick={() => setCreating(true)}>New agent…</Button>}
      />
      <div className="px-4 py-3">
        {agents.query.isPending ? <Spinner label="Loading your agents" />
          : agents.query.error ? <Refusal error={agents.query.error} />
          : agents.items.length === 0 ? <Empty>No agents beneath your seat yet.</Empty>
          : <>
              <ul className="divide-y divide-line border-y border-line">{agents.items.map((a) => <AgentRow key={a.id} agent={a} />)}</ul>
              <LoadMore list={agents} noun="agents" />
            </>}
      </div>
      {creating && <NewAgentDialog onClose={() => setCreating(false)} />}
    </div>
  );
}

function AgentRow({ agent }: { agent: AgentSeat }): ReactElement {
  const words = useCapabilityWords();
  const canRead = useCan("org_agent:read");
  const canChat = useCan("org_agent:chat");
  const canConverse = useCan("org_agent:converse");
  const system = agent.layer === "system";
  const limits = Object.entries(agent.limits);
  return (
    <li className="space-y-1 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={cn("flex items-center gap-1 font-medium", system ? "text-system" : "text-agent")}>
          <AgentIcon /> {agent.title} <span className="text-xs text-muted">· AI · {agent.layer}</span>
          {agent.stopped && <Badge variant="error">Stopped</Badge>}
        </span>
        <span className="flex gap-3">
          {canChat && <Link to={`/agents/${agent.id}/talk`} className="text-neutral hover:text-fg">Talk to it</Link>}
          {canConverse && <Link to={`/agents/${agent.id}/setup`} className="text-neutral hover:text-fg">Change by conversation</Link>}
          {canRead && <Link to={`/agents/${agent.id}`} className="text-neutral hover:text-fg">Details</Link>}
        </span>
      </div>
      {agent.description && <p className="line-clamp-2 text-muted">{agent.description}</p>}
      <p>
        <span className="text-muted">May do: </span>
        {agent.delegated.length ? agent.delegated.map(words).join(" · ") : "nothing yet"}
      </p>
      {limits.length > 0 && (
        <ul className="space-y-1">
          {limits.map(([key, limit]) => (
            <li key={key}><span className="text-muted">{words(key)}: </span>
              <RuleText sentence={limit.description} expression={limit.condition} /></li>
          ))}
        </ul>
      )}
    </li>
  );
}

function NewAgentDialog({ onClose }: { onClose: () => void }): ReactElement {
  const nameId = useId();
  const [title, setTitle] = useState("");
  const [system, setSystem] = useState(false);
  const create = useCreateAgentSeat();
  const assistant = useSetupAssistant();
  const navigate = useNavigate();

  function submit(e: FormEvent): void {
    e.preventDefault();
    create.mutate({ title: title.trim(), layer: system ? "system" : "business" }, {
      onSuccess: (seat) => navigate(assistant.data?.installed ? `/agents/${seat.id}/setup?new=1` : `/agents/${seat.id}`),
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} className="w-full max-w-md">
      <form onSubmit={submit} className="space-y-3">
        <DialogHeader>
          <DialogTitle>New agent</DialogTitle>
          <DialogDescription>It sits beneath your seat and can do nothing until you agree what it does.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          <Label htmlFor={nameId}>Name</Label>
          <Input id={nameId} value={title} required onChange={(e) => setTitle(e.target.value)} placeholder="Kumari's assistant" />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={system} onChange={(e) => setSystem(e.target.checked)} className="h-4 w-4 accent-accent" />
          It works on the system itself (a system agent), not the garage's business
        </label>
        <Refusal error={create.error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={create.isPending || !title.trim()}>
            {assistant.data?.installed ? "Name it and set it up" : "Name it"}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
