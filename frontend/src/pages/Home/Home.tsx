import type { ReactElement } from "react";
import { JoinCompany } from "./JoinCompany";
import { Arrivals, CustomersReplied, JobsByStage, Money, Parts, QuickActions, ThisWeek, WaitingOnYou } from "./Widgets";
import { Refusal } from "../../components/Refusal";
import { Spinner } from "../../components/ui/Spinner";
import { useEntitlements } from "../../lib/entitlements";
import { GARAGE_ZONE } from "../../lib/garageTime";
import { useSeats } from "../../lib/seats";

/**
 * The landing page: who you act as, then the blocks your seat's work implies
 * (Widgets.tsx — each gated by its capability, so the advisor, storekeeper,
 * finance and the CEO each get their own home). An invited person who has not
 * joined yet is helped to join.
 */
export default function Home(): ReactElement {
  const entitlements = useEntitlements();
  const seats = useSeats();

  if (entitlements.isPending) return <div className="p-4"><Spinner label="Loading" /></div>;
  if (entitlements.error) return <div className="p-4"><Refusal error={entitlements.error} /></div>;

  const { tenant_id, seat_id } = entitlements.data;
  const seat = seats.data?.seats.find((s) => s.id === seat_id);
  return (
    <div className="space-y-4 p-4">
      <div>
        <p className="font-mono text-xs text-muted">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", timeZone: GARAGE_ZONE })}</p>
        <h1 className="text-xl font-semibold">{greeting()}</h1>
        {seat && <p className="text-sm text-muted">Acting as <span className="text-fg">{seat.title}</span></p>}
      </div>
      {tenant_id === null ? (
        <JoinCompany />
      ) : !seat_id ? (
        <p className="max-w-xl text-sm text-muted">
          You have joined, but hold no position yet. Your garage manager or administrator appoints you on the chart.
        </p>
      ) : (
        <>
          <QuickActions />
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <WaitingOnYou />
            <Arrivals />
            <JobsByStage />
            <CustomersReplied />
            <Parts />
            <Money />
            <ThisWeek />
          </div>
        </>
      )}
    </div>
  );
}

function greeting(): string {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}
