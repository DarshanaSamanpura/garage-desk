import { useState, type ReactElement } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useCheckIn, useCreateBooking, usePromise, useServiceDue, useVehicle } from "./hooks";
import { JOB_WORDS } from "./words";
import { FormDialog } from "../../components/FormDialog";
import { numberOrNull, orNull } from "../../lib/forms";
import { Empty, PageHeader, Section } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { StatusChip } from "../../components/StatusChip";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";
import { day } from "../../lib/money";

/** One vehicle: what it is, when its next service is due, its history, and checking it in. */
export default function VehicleDetail(): ReactElement {
  const { vehicleId = "" } = useParams();
  const vehicle = useVehicle(vehicleId);
  const can = { checkIn: useCan("job:check_in"), book: useCan("booking:create"), service: useCan("vehicle:update") };
  const checkIn = useCheckIn();
  const promise = usePromise();
  const canPromise = useCan("job:promise");
  const book = useCreateBooking();
  const service = useServiceDue(vehicleId);
  const navigate = useNavigate();
  const [open, setOpen] = useState<"checkin" | "book" | "service" | null>(null);

  if (vehicle.isPending) return <div className="p-4"><Spinner label="Loading the vehicle" /></div>;
  if (vehicle.error) return <Refusal error={vehicle.error} className="m-4" />;
  const v = vehicle.data;

  return (
    <div>
      <PageHeader title={<><Link to={`/customers/${v.customer_id}`} className="text-muted hover:text-fg">Customer</Link> / <span className="font-mono">{v.registration}</span></>}
        intro={`${v.make} ${v.model}${v.year ? ` ${v.year}` : ""}${v.mileage_km ? ` · ${v.mileage_km.toLocaleString()} km` : ""}`}
        action={<div className="flex flex-wrap gap-2">
          {can.checkIn && <Button size="sm" onClick={() => { checkIn.reset(); setOpen("checkin"); }}>Check in</Button>}
          {can.book && <Button size="sm" variant="outline" onClick={() => { book.reset(); setOpen("book"); }}>Book</Button>}
          {can.service && <Button size="sm" variant="outline" onClick={() => { service.reset(); setOpen("service"); }}>Next service…</Button>}
        </div>} />
      <Section title="Next service">
        <p className="text-sm">{v.next_service_on ? `On ${day(v.next_service_on)}` : "No date set"}
          {v.next_service_km ? ` · at ${v.next_service_km.toLocaleString()} km` : ""}</p>
      </Section>
      <Section title="History" count={v.history.length}>
        {v.history.length === 0 ? <Empty>No jobs yet.</Empty> : (
          <ul className="divide-y divide-line text-sm">
            {v.history.map((j) => (
              <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Link to={`/jobs/${j.id}`} className="text-neutral hover:text-fg">{day(j.opened_at)} · {j.complaint || "No complaint recorded"}</Link>
                <StatusChip tone={JOB_WORDS[j.status][1]}>{JOB_WORDS[j.status][0]}</StatusChip>
              </li>
            ))}
          </ul>
        )}
      </Section>
      {open === "checkin" && (
        <FormDialog title={`Check in ${v.registration}`} confirm="Check in" onClose={() => setOpen(null)}
          pending={checkIn.isPending} error={checkIn.error}
          fields={[{ name: "complaint", label: "What the customer said", type: "textarea" },
            { name: "mileage", label: "Mileage (km)", type: "number" },
            ...(canPromise ? [{ name: "promised", label: "Promised for, Colombo time (optional)", type: "datetime-local" as const }] : [])]}
          onSubmit={(f) => checkIn.mutate({ vehicle_id: v.id, complaint: f.complaint, mileage_in_km: numberOrNull(f.mileage), booking_id: null },
            { onSuccess: (job) => {
              // The car is in either way; if the promise is refused, the job card shows none and it is set there.
              if (f.promised) promise.mutate({ jobId: job.id, promised_at: f.promised });
              navigate(`/jobs/${job.id}`);
            } })} />
      )}
      {open === "book" && (
        <FormDialog title={`Book ${v.registration}`} confirm="Book" onClose={() => setOpen(null)} pending={book.isPending} error={book.error}
          fields={[{ name: "due_at", label: "When (Colombo time)", type: "datetime-local", required: true },
            { name: "complaint", label: "For", type: "textarea", placeholder: "40,000 km service" }]}
          onSubmit={(f) => book.mutate({ vehicle_id: v.id, due_at: f.due_at, complaint: f.complaint }, { onSuccess: () => setOpen(null) })} />
      )}
      {open === "service" && (
        <FormDialog title="Next service" confirm="Save" onClose={() => setOpen(null)} pending={service.isPending} error={service.error}
          fields={[{ name: "mileage", label: "Mileage now (km)", type: "number", initial: v.mileage_km ? String(v.mileage_km) : "" },
            { name: "on", label: "Next service on", type: "date", initial: v.next_service_on ?? "" },
            { name: "km", label: "Or at (km)", type: "number", initial: v.next_service_km ? String(v.next_service_km) : "" }]}
          onSubmit={(f) => service.mutate({ mileage_km: numberOrNull(f.mileage), next_service_on: orNull(f.on), next_service_km: numberOrNull(f.km) },
            { onSuccess: () => setOpen(null) })} />
      )}
    </div>
  );
}
