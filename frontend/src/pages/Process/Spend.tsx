import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import { useSpend } from "./hooks";
import { AgentIcon } from "../../components/AgentIcon";
import { Empty, PageHeader } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Spinner } from "../../components/ui/Spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import { cn } from "../../lib/utils";
import type { BudgetPeriod } from "../../types/org";

const PERIODS: readonly BudgetPeriod[] = ["day", "week", "month"];

/**
 * What the agents beneath the person's seat used this period, against their
 * budgets, with totals per measure. The measures are what the garage's
 * capabilities record, named as they are recorded.
 */
export default function Spend(): ReactElement {
  const [period, setPeriod] = useState<BudgetPeriod>("day");
  const spend = useSpend(period);
  const metrics = Object.keys(spend.data?.totals ?? {}).sort();

  return (
    <div>
      <PageHeader title="Spend" intro="What your agents used, against their budgets. At a budget's cap an agent stops and asks." />
      <Tabs value={period} onValueChange={(v) => setPeriod(PERIODS.find((p) => p === v) ?? "day")} className="px-4 py-3">
        <TabsList>
          <TabsTrigger value="day">Today</TabsTrigger>
          <TabsTrigger value="week">This week</TabsTrigger>
          <TabsTrigger value="month">This month</TabsTrigger>
        </TabsList>
        <TabsContent value={period}>
          {spend.isPending ? <Spinner label="Loading spend" />
            : spend.error ? <Refusal error={spend.error} />
            : spend.data.seats.length === 0 ? <Empty>No agent spent anything this {period}.</Empty> : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-muted">
                    <th scope="col" className="py-1.5 pr-3 font-medium">Agent</th>
                    {metrics.map((m) => <th key={m} scope="col" className="py-1.5 pr-3 text-right font-medium">{m}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {spend.data.seats.map((s) => (
                    <tr key={s.id} className="border-b border-line">
                      <td className="py-2 pr-3">
                        <Link to={`/agents/${s.id}`} className="inline-flex items-center gap-1 text-agent hover:text-fg"><AgentIcon /> {s.title}</Link>
                      </td>
                      {metrics.map((m) => {
                        const v = s.spent[m];
                        const over = v?.cap != null && v.amount >= v.cap;
                        return (
                          <td key={m} className={cn("py-2 pr-3 text-right font-mono tabular-nums", over && "text-negative")}>
                            {v ? <>{v.amount.toLocaleString()}{v.cap != null && <span className="text-muted"> / {v.cap.toLocaleString()}</span>}</> : "—"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="font-medium">
                    <th scope="row" className="py-2 pr-3 text-left">Total</th>
                    {metrics.map((m) => <td key={m} className="py-2 pr-3 text-right font-mono tabular-nums">{spend.data.totals[m].toLocaleString()}</td>)}
                  </tr>
                </tfoot>
              </table>
            )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
