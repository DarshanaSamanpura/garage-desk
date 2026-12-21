import { useState, type ReactElement } from "react";
import { useAddSupplier, useSuppliers } from "./hooks";
import { FormDialog } from "../../components/FormDialog";
import { Empty, LoadMore, PageHeader } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";
import { orNull } from "../../lib/forms";

/** The company's suppliers. A supplier needs an email before an order can be sent to it. */
export default function Suppliers(): ReactElement {
  const suppliers = useSuppliers();
  const canAdd = useCan("supplier:create");
  const add = useAddSupplier();
  const [adding, setAdding] = useState(false);
  return (
    <div>
      <PageHeader title="Suppliers" intro="Orders are emailed to the supplier's address."
        action={canAdd && <Button size="sm" onClick={() => { add.reset(); setAdding(true); }}>Add a supplier</Button>} />
      <div className="px-4 py-3">
        {suppliers.isPending ? <Spinner label="Loading suppliers" /> : suppliers.error ? <Refusal error={suppliers.error} />
          : suppliers.data.length === 0 ? <Empty>No suppliers yet.</Empty> : (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-muted">
                <th scope="col" className="py-1.5 pr-3 font-medium">Name</th>
                <th scope="col" className="py-1.5 pr-3 font-medium">Email</th>
                <th scope="col" className="py-1.5 font-medium">Terms</th>
              </tr></thead>
              <tbody>
                {suppliers.data.map((s) => (
                  <tr key={s.id} className="border-b border-line">
                    <td className="py-2 pr-3">{s.name}</td>
                    <td className="py-2 pr-3">{s.email ?? <span className="text-accent">none — orders cannot be sent</span>}</td>
                    <td className="py-2">{s.terms ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        <LoadMore list={suppliers.list} noun="suppliers" />
      </div>
      {adding && (
        <FormDialog title="Add a supplier" confirm="Add it" onClose={() => setAdding(false)} pending={add.isPending} error={add.error}
          fields={[{ name: "name", label: "Name", required: true }, { name: "email", label: "Email for orders", type: "email" },
            { name: "terms", label: "Terms", placeholder: "30 days" }]}
          onSubmit={(v) => add.mutate({ name: v.name, email: orNull(v.email), terms: v.terms }, { onSuccess: () => setAdding(false) })} />
      )}
    </div>
  );
}
