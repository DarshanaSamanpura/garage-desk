import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import { useAllInvoices, useInvoices, type InvoiceView } from "./hooks";
import { Empty, LoadMore, PageHeader } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Spinner } from "../../components/ui/Spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import { dayIsPast } from "../../lib/garageTime";
import { amount, day } from "../../lib/money";
import { cn } from "../../lib/utils";

const VIEWS: readonly InvoiceView[] = ["open", "overdue", "all"];

/** Invoices and receivables: what is still owed, what is overdue, everything issued. */
export default function Invoices(): ReactElement {
  const [view, setView] = useState<InvoiceView>("open");
  const invoices = useInvoices(view);
  const every = useAllInvoices(view);  // the footer's total covers the whole list, not the pages shown
  const owed = every.data?.reduce((t, i) => t + i.owed, 0);
  return (
    <div>
      <PageHeader title="Invoices & receivables" intro="Issued invoices are read-only: a correction is a credit note, refund or write-off." />
      <Tabs value={view} onValueChange={(v) => setView(VIEWS.find((x) => x === v) ?? "open")} className="px-4 py-3">
        <TabsList>
          <TabsTrigger value="open">Owed</TabsTrigger><TabsTrigger value="overdue">Overdue</TabsTrigger><TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
        <TabsContent value={view}>
          {invoices.isPending ? <Spinner label="Loading invoices" /> : invoices.error ? <Refusal error={invoices.error} />
            : invoices.data.length === 0 ? <Empty>None.</Empty> : (
              <table className="w-full text-sm">
                <thead><tr className="border-b border-line text-left text-xs text-muted">
                  <th scope="col" className="py-1.5 pr-3 font-medium">Invoice</th>
                  <th scope="col" className="py-1.5 pr-3 font-medium">Issued</th>
                  <th scope="col" className="py-1.5 pr-3 font-medium">Due</th>
                  <th scope="col" className="py-1.5 pr-3 text-right font-medium">Total (LKR)</th>
                  <th scope="col" className="py-1.5 text-right font-medium">Owed (LKR)</th>
                </tr></thead>
                <tbody>
                  {invoices.data.map((i) => {
                    const late = i.owed > 0 && !!i.due_on && dayIsPast(i.due_on);
                    return (
                      <tr key={i.id} className="border-b border-line hover:bg-raised">
                        <td className="py-2 pr-3"><Link to={`/invoices/${i.id}`} className="font-mono text-neutral hover:text-fg">{i.number}</Link></td>
                        <td className="py-2 pr-3 font-mono text-xs">{day(i.issued_at)}</td>
                        <td className={cn("py-2 pr-3 font-mono text-xs", late && "text-negative")}>{day(i.due_on)}{late && " · overdue"}</td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums">{amount(i.total)}</td>
                        <td className="py-2 text-right font-mono tabular-nums">{amount(i.owed)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot><tr className="font-semibold"><th scope="row" colSpan={4} className="py-2 pr-3 text-left">Owed in this list</th>
                  <td className="py-2 text-right font-mono tabular-nums">{owed === undefined ? "…" : amount(owed)}</td></tr></tfoot>
              </table>
            )}
          <LoadMore list={invoices.list} noun="invoices" />
        </TabsContent>
      </Tabs>
    </div>
  );
}
