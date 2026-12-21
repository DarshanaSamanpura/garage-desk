import { useState, type ReactElement } from "react";
import { Link, useParams } from "react-router-dom";
import { useAddVehicle, useCustomer, useUpdateContact } from "./hooks";
import { FormDialog } from "../../components/FormDialog";
import { orNull } from "../../lib/forms";
import { Empty, PageHeader, Section } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";
import { day } from "../../lib/money";

/** One customer: contact details (as far as the seat may see them) and their vehicles. */
export default function CustomerDetail(): ReactElement {
  const { customerId = "" } = useParams();
  const customer = useCustomer(customerId);
  const canEdit = useCan("customer:update");
  const canAddVehicle = useCan("vehicle:create");
  const update = useUpdateContact(customerId);
  const addVehicle = useAddVehicle(customerId);
  const [open, setOpen] = useState<"contact" | "vehicle" | null>(null);

  if (customer.isPending) return <div className="p-4"><Spinner label="Loading the customer" /></div>;
  if (customer.error) return <Refusal error={customer.error} className="m-4" />;
  const c = customer.data;

  return (
    <div>
      <PageHeader title={<><Link to="/customers" className="text-muted hover:text-fg">Customers</Link> / {c.name}</>}
        intro={`${c.garage} garage`}
        action={canEdit && <Button size="sm" variant="outline" onClick={() => { update.reset(); setOpen("contact"); }}>Change contact details</Button>} />
      <Section title="Contact">
        <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
          <dt className="text-muted">Phone</dt><dd className="font-mono">{c.phone ?? "—"}</dd>
          <dt className="text-muted">Email</dt><dd>{c.email ?? "—"}</dd>
          <dt className="text-muted">Address</dt><dd>{c.address ?? "—"}</dd>
        </dl>
      </Section>
      <Section title="Vehicles" count={c.vehicles.length}
        action={canAddVehicle && <Button size="sm" variant="outline" onClick={() => { addVehicle.reset(); setOpen("vehicle"); }}>Add a vehicle</Button>}>
        {c.vehicles.length === 0 ? <Empty>No vehicles yet.</Empty> : (
          <ul className="divide-y divide-line text-sm">
            {c.vehicles.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Link to={`/vehicles/${v.id}`} className="font-mono text-neutral hover:text-fg">{v.registration}</Link>
                <span>{v.make} {v.model}{v.year ? ` ${v.year}` : ""}</span>
                <span className="text-muted">Next service {v.next_service_on ? day(v.next_service_on) : v.next_service_km ? `at ${v.next_service_km.toLocaleString()} km` : "not set"}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      {open === "contact" && (
        <FormDialog title="Contact details" confirm="Save" onClose={() => setOpen(null)} pending={update.isPending} error={update.error}
          fields={[{ name: "phone", label: "Phone", type: "tel", initial: c.phone ?? "" },
            { name: "email", label: "Email", type: "email", initial: c.email ?? "" },
            { name: "address", label: "Address", type: "textarea", initial: c.address ?? "" }]}
          onSubmit={(v) => update.mutate({ phone: orNull(v.phone), email: orNull(v.email), address: orNull(v.address) },
            { onSuccess: () => setOpen(null) })} />
      )}
      {open === "vehicle" && (
        <FormDialog title="Add a vehicle" confirm="Add vehicle" onClose={() => setOpen(null)} pending={addVehicle.isPending} error={addVehicle.error}
          fields={[{ name: "registration", label: "Plate", required: true, placeholder: "CAB-4521" },
            { name: "make", label: "Make", required: true, placeholder: "Nissan" },
            { name: "model", label: "Model", required: true, placeholder: "X-Trail" }]}
          onSubmit={(v) => addVehicle.mutate({ registration: v.registration, make: v.make, model: v.model },
            { onSuccess: () => setOpen(null) })} />
      )}
    </div>
  );
}
