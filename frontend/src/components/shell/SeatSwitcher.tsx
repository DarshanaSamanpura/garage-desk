import { useId, type ReactElement } from "react";
import { Refusal } from "../Refusal";
import { Select } from "../ui/Select";
import { useActingSeatId, useChooseSeat, useSeats } from "../../lib/seats";

/**
 * "Acting as" — the position the person acts in. Holding several, they switch
 * here; everything on screen refetches with the new seat (lib/seats.ts).
 */
export function SeatSwitcher(): ReactElement | null {
  const id = useId();
  const { data } = useSeats();
  const acting = useActingSeatId();
  const choose = useChooseSeat();
  if (!data) return null;
  if (data.seats.length === 0) {
    return <span className="text-sm text-muted">No position yet</span>;
  }
  const current = data.chosen ?? acting ?? data.seats[0].id;
  if (data.seats.length === 1) {
    return (
      <span className="text-sm text-muted truncate">
        Acting as <span className="text-fg font-medium">{data.seats[0].title}</span>
      </span>
    );
  }
  return (
    <div className="flex items-center gap-2 min-w-0">
      <label htmlFor={id} className="text-sm text-muted whitespace-nowrap">Acting as</label>
      <Select
        id={id}
        value={current}
        disabled={choose.isPending}
        onChange={(e) => choose.mutate(e.target.value)}
        className="py-1 text-sm max-w-64"
      >
        {data.seats.map((seat) => (
          <option key={seat.id} value={seat.id}>{seat.title}</option>
        ))}
      </Select>
      <Refusal error={choose.error} className="absolute top-12 left-4 z-50 max-w-md" />
    </div>
  );
}
