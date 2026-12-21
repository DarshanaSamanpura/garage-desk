import { useState, type FormEvent, type ReactElement } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAgentSeat, useCapabilityWords, useRetireAgent } from "./hooks";
import { AgentIcon } from "../../components/AgentIcon";
import { Markdown } from "../../components/Markdown";
import { PageHeader } from "../../components/Page";
import { ProposalCard } from "../../components/ProposalCard";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { Textarea } from "../../components/ui/Textarea";
import { isApiError } from "../../lib/api";
import { useCan } from "../../lib/entitlements";
import { useApplyProposals, useConverse, useSetupAssistant } from "../../lib/setup";
import type { AgentSeatDetail, SetupProposal, SetupTurn } from "../../types/org";

/**
 * Setting up or changing an agent by conversation (VIRTUAL-EMPLOYEES-FRONTEND.md
 * §4, rule 7, F9). The assistant proposes; each proposal is a card the person
 * accepts or asks to change; nothing applies until the final "Apply", and then
 * only through lib/setup. With no assistant installed, the seat page is offered.
 */
export default function SetupConversation(): ReactElement {
  const { seatId = "" } = useParams();
  const assistant = useSetupAssistant();
  const seat = useAgentSeat(seatId);

  if (assistant.isPending || seat.isPending) return <div className="p-4"><Spinner label="Loading" /></div>;
  if (seat.error) return <div className="p-4"><Refusal error={seat.error} /></div>;
  if (assistant.error || !assistant.data.installed) return <NoAssistant seatId={seatId} />;
  return <Conversation seat={seat.data} />;
}

function NoAssistant({ seatId }: { seatId: string }): ReactElement {
  return (
    <div className="space-y-2 p-4 text-sm">
      <p>No setup assistant is installed, so this agent is set up with the detailed form.</p>
      <Link to={`/agents/${seatId}`} className="text-neutral hover:text-fg">Open the agent's page</Link>
    </div>
  );
}

const sameProposal = (a: SetupProposal, b: SetupProposal): boolean => JSON.stringify(a) === JSON.stringify(b);

function Conversation({ seat }: { seat: AgentSeatDetail }): ReactElement {
  const [params] = useSearchParams();
  const isNew = params.get("new") === "1";
  const words = useCapabilityWords();
  const converse = useConverse(seat.id);
  const apply = useApplyProposals(seat.id);
  const [turns, setTurns] = useState<SetupTurn[]>([]);
  const [offer, setOffer] = useState<{ proposal: SetupProposal | null; suggestions: string[] }>({ proposal: null, suggestions: [] });
  const [agreed, setAgreed] = useState<SetupProposal[]>([]);
  const [reviewing, setReviewing] = useState(false);
  const [input, setInput] = useState("");

  if (isApiError(converse.error) && converse.error.code === "assistant_not_installed") return <NoAssistant seatId={seat.id} />;

  function say(text: string): void {
    const next: SetupTurn[] = [...turns, { speaker: "person", text }];
    setTurns(next);
    setOffer({ proposal: null, suggestions: [] });
    // `pending`: what the person accepted but has not applied, so the assistant never offers it again (CRADLE-DECISIONS.md #70)
    converse.mutate({ turns: next, pending: agreed }, {
      onSuccess: (reply) => {
        setTurns([...next, { speaker: "assistant", text: reply.text }]);
        setOffer({ proposal: reply.proposal, suggestions: reply.suggestions });
      },
    });
  }

  function submit(e: FormEvent): void {
    e.preventDefault();
    if (input.trim()) say(input.trim());
    setInput("");
  }

  function accept(): void {
    const p = offer.proposal;
    if (p && !agreed.some((a) => sameProposal(a, p))) setAgreed([...agreed, p]);
    setOffer({ ...offer, proposal: null });
  }

  const card = (p: SetupProposal) => <ProposalCard proposal={p} capabilityWords={words} eventWords={seat.event_descriptions} />;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title={<span className="flex items-center gap-2 text-agent"><AgentIcon /> {isNew ? "Setting up" : "Changing"} {seat.title}</span>}
        intro="Tell the assistant in your own words. Nothing changes until you press Apply."
        action={<Link to={`/agents/${seat.id}`} className="text-sm text-neutral hover:text-fg">Use the detailed form instead</Link>}
      />
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {!isNew && <NowCard seat={seat} words={words} />}
            <p className="border-l-2 border-agent pl-3 text-sm">
              {isNew ? `What should ${seat.title} do for you? Tell me in your own words.` : `What would you like to change about ${seat.title}?`}
            </p>
            {turns.map((t, i) => (
              t.speaker === "assistant"
                ? <Markdown key={i} text={t.text} className="border-l-2 border-agent pl-3 text-sm" />
                : <p key={i} className="ml-8 rounded-ds bg-raised px-3 py-2 text-sm whitespace-pre-wrap">{t.text}</p>
            ))}
            {converse.isPending && <Spinner label="The assistant is thinking" />}
            {converse.error && <Refusal error={converse.error} />}
            {offer.proposal && (
              <section aria-label="Proposal" className="space-y-2 rounded-ds-lg border border-agent bg-agent-dim p-3">
                <p className="text-xs font-semibold text-agent">PROPOSAL</p>
                {card(offer.proposal)}
                <div className="flex gap-2">
                  <Button size="sm" onClick={accept}>Looks right</Button>
                  <Button size="sm" variant="outline" onClick={() => setOffer({ ...offer, proposal: null })}>Change it</Button>
                </div>
              </section>
            )}
            {offer.suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2" aria-label="Suggested replies">
                {offer.suggestions.map((s) => <Button key={s} size="sm" variant="ghost" onClick={() => say(s)}>{s}</Button>)}
              </div>
            )}
          </div>
          <form onSubmit={submit} className="flex gap-2 border-t border-line p-3">
            <Textarea rows={2} value={input} onChange={(e) => setInput(e.target.value)} aria-label="Your reply to the assistant"
              disabled={converse.isPending} className="flex-1" />
            <Button type="submit" disabled={converse.isPending || !input.trim()}>Send</Button>
          </form>
        </div>
        <Agreed seat={seat} agreed={agreed} card={card} reviewing={reviewing} setReviewing={setReviewing}
          apply={apply} onRemove={(i) => setAgreed(agreed.filter((_, j) => j !== i))} isNew={isNew} />
      </div>
    </div>
  );
}

/** How the seat works now — the starting card when changing an existing agent. */
function NowCard({ seat, words }: { seat: AgentSeatDetail; words: (k: string) => string }): ReactElement {
  return (
    <section aria-label="How it works now" className="rounded-ds-lg border border-line bg-surface p-3 text-sm">
      <p className="text-xs font-semibold text-muted">HOW IT WORKS NOW</p>
      <p>May do: {seat.delegated.length ? seat.delegated.map(words).join(" · ") : "nothing"}</p>
      <p>Wakes on: {seat.subscriptions.length ? seat.subscriptions.map((s) => seat.event_descriptions[s.event_key] ?? s.event_key).join(" · ") : "nothing"}</p>
    </section>
  );
}

function Agreed(props: {
  seat: AgentSeatDetail; agreed: SetupProposal[]; card: (p: SetupProposal) => ReactElement; reviewing: boolean;
  setReviewing: (v: boolean) => void; apply: ReturnType<typeof useApplyProposals>; onRemove: (i: number) => void; isNew: boolean;
}): ReactElement {
  const { seat, agreed, card, reviewing, setReviewing, apply, onRemove, isNew } = props;
  const canRetire = useCan("org_agent:retire");
  const retire = useRetireAgent(seat.id);
  const navigate = useNavigate();
  const result = apply.data;
  const empty = seat.delegated.length === 0 && seat.subscriptions.length === 0 && !result?.applied.length;

  return (
    <aside aria-label="Agreed so far" className="w-full space-y-3 border-t border-line bg-surface p-3 text-sm md:w-80 md:border-l md:border-t-0">
      <h2 className="font-semibold">{reviewing ? "Everything you are about to apply" : "Agreed so far"}</h2>
      {agreed.length === 0 ? <p className="text-muted">Nothing yet.</p> : (
        <ol className="space-y-2">
          {agreed.map((p, i) => (
            <li key={i} className="rounded-ds border border-line p-2">
              {card(p)}
              {!reviewing && !result && <Button size="sm" variant="ghost" onClick={() => onRemove(i)}>Drop</Button>}
            </li>
          ))}
        </ol>
      )}
      {result ? (
        <div role="status" className="space-y-2">
          <p className={result.failed ? "text-accent" : "text-positive"}>
            Applied {result.applied.length} of {agreed.length}.
          </p>
          {result.failed && (
            <>
              <p>Stopped at:</p>
              {card(result.failed.proposal)}
              <Refusal error={result.failed.error} />
            </>
          )}
          <Link to={`/agents/${seat.id}`} className="text-neutral hover:text-fg">Open the agent's page</Link>
        </div>
      ) : reviewing ? (
        <div className="space-y-2">
          <Refusal error={apply.error} />
          <div className="flex gap-2">
            <Button disabled={apply.isPending} onClick={() => apply.mutate(agreed)}>Apply</Button>
            <Button variant="outline" onClick={() => setReviewing(false)}>Back</Button>
          </div>
        </div>
      ) : (
        <Button disabled={agreed.length === 0} onClick={() => setReviewing(true)}>Review and apply…</Button>
      )}
      <p className="text-xs text-muted">Nothing changes until you press Apply.</p>
      {isNew && empty && canRetire && (
        <div className="border-t border-line pt-2">
          <Button size="sm" variant="ghost" disabled={retire.isPending}
            onClick={() => retire.mutate(undefined, { onSuccess: () => navigate("/agents") })}>
            Discard this agent — it has nothing yet
          </Button>
          <Refusal error={retire.error} />
        </div>
      )}
    </aside>
  );
}
