import { useState, type ReactElement } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useBookings, useCheckIn } from "./hooks";
import { today } from "./words";
import { Empty, LoadMore, PageHeader } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { StatusChip } from "../../components/StatusChip";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";
import { clock } from "../../lib/money";
import type { Booking } from "../../types/garage";

/** The day's arrivals, and checking one in from its booking. Book from a vehicle's page. */
export default function Bookings(): ReactElement {
  const [date, setDate] = useState(today());
  const bookings = useBookings(date);
  // Held by the page, not the row: a checked-in booking leaves the list when it refreshes,
  // and a row's own mutation would then never open the job card.
  const checkIn = useCheckIn();
  const navigate = useNavigate();
  const canCheckIn = useCan("job:check_in");
  const checkInto = (b: Booking): void => checkIn.mutate(
    { vehicle_id: b.vehicle_id, complaint: b.complaint, mileage_in_km: null, booking_id: b.id },
    { onSuccess: (job) => navigate(`/jobs/${job.id}`) });

  return (
    <div>
      <PageHeader title="Bookings" intro="Who is arriving. To book a car, open it from Customers & vehicles."
        action={<Input type="date" value={date} onChange={(e) => setDate(e.target.value || today())} aria-label="Day" className="w-44 py-1" />} />
      <div className="px-4 py-3">
        <Refusal error={checkIn.error} className="mb-2" />
        {bookings.isPending ? <Spinner label="Loading bookings" />
          : bookings.error ? <Refusal error={bookings.error} />
          : bookings.data.length === 0 ? <Empty>No bookings that day.</Empty> : (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-muted">
                <th scope="col" className="py-1.5 pr-3 font-medium">Time</th>
                <th scope="col" className="py-1.5 pr-3 font-medium">For</th>
                <th scope="col" className="py-1.5 pr-3 font-medium">Status</th>
                <th scope="col" className="py-1.5"><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody>{bookings.data.map((b) => (
                <Row key={b.id} booking={b} onCheckIn={canCheckIn ? () => checkInto(b) : undefined} busy={checkIn.isPending} />
              ))}</tbody>
            </table>
          )}
        <LoadMore list={bookings.list} noun="bookings" />
      </div>
    </div>
  );
}

function Row({ booking: b, onCheckIn, busy }: { booking: Booking; onCheckIn?: () => void; busy: boolean }): ReactElement {
  return (
    <tr className="border-b border-line align-top">
      <td className="py-2 pr-3 font-mono">{clock(b.due_at)}</td>
      <td className="py-2 pr-3"><Link to={`/vehicles/${b.vehicle_id}`} className="text-neutral hover:text-fg">{b.complaint || "Booking"}</Link></td>
      <td className="py-2 pr-3">
        <StatusChip tone={b.status === "booked" ? "attention" : "quiet"}>{b.status === "booked" ? "Booked" : b.status === "checked_in" ? "Checked in" : "Cancelled"}</StatusChip>
      </td>
      <td className="py-2 text-right">
        {onCheckIn && b.status === "booked" && (
          <Button size="sm" variant="outline" disabled={busy} onClick={onCheckIn}>Check in</Button>
        )}
      </td>
    </tr>
  );
}
