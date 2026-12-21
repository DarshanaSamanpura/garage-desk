import type { ReactElement } from "react";
import { useBottlenecks, waitingWords } from "./hooks";
import { AgentIcon } from "../../components/AgentIcon";
import { Empty, PageHeader, Section } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Spinner } from "../../components/ui/Spinner";
import { cn } from "../../lib/utils";
import { when } from "../../lib/money";
import { KIND_WORDS } from "../Inbox/words";

/** Where work is piling up: waiting work per agent seat and pile (piles are always agents'), and open requests per seat. */
export default function Bottlenecks(): ReactElement {
  const data = useBottlenecks();
  return (
    <div>
      <PageHeader title="Bottlenecks" intro="Work waiting in each agent's piles and requests waiting on people, across your part of the chart." />
      {data.isPending ? <div className="p-4"><Spinner label="Loading" /></div>
        : data.error ? <Refusal error={data.error} className="m-4" /> : (
          <>
            <Section title="Work waiting" count={data.data.piles.length}>
              {data.data.piles.length === 0 ? <Empty>No piles.</Empty> : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs text-muted">
                      <th scope="col" className="py-1.5 pr-3 font-medium">Seat</th>
                      <th scope="col" className="py-1.5 pr-3 font-medium">Pile</th>
                      <th scope="col" className="py-1.5 pr-3 text-right font-medium">Waiting</th>
                      <th scope="col" className="py-1.5 pr-3 text-right font-medium">Stuck</th>
                      <th scope="col" className="py-1.5 text-right font-medium">Oldest</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.data.piles.map((p) => (
                      <tr key={`${p.seat}-${p.pile}`} className="border-b border-line">
                        <td className="py-2 pr-3"><span className="inline-flex items-center gap-1 text-agent"><AgentIcon /> {p.seat}</span></td>
                        <td className="py-2 pr-3 font-mono text-xs">{p.pile}</td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums">{waitingWords(p.waiting, p.more)}</td>
                        <td className={cn("py-2 pr-3 text-right font-mono tabular-nums", p.stuck && "text-negative")}>{p.stuck ?? "—"}</td>
                        <td className="py-2 text-right font-mono text-xs text-muted">{p.oldest ? when(p.oldest) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Section>
            <Section title="Requests waiting on people" count={data.data.items.length}>
              {data.data.items.length === 0 ? <Empty>No open requests.</Empty> : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs text-muted">
                      <th scope="col" className="py-1.5 pr-3 font-medium">Seat</th>
                      <th scope="col" className="py-1.5 pr-3 font-medium">Kind</th>
                      <th scope="col" className="py-1.5 pr-3 text-right font-medium">Open</th>
                      <th scope="col" className="py-1.5 text-right font-medium">Overdue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.data.items.map((i) => (
                      <tr key={`${i.title}-${i.kind}`} className="border-b border-line">
                        <td className="py-2 pr-3">{i.title}</td>
                        <td className="py-2 pr-3">{KIND_WORDS[i.kind]}</td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums">{i.open}</td>
                        <td className={cn("py-2 text-right font-mono tabular-nums", i.overdue > 0 && "text-negative")}>{i.overdue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Section>
          </>
        )}
    </div>
  );
}
