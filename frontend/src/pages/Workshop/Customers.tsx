import { useState, type ReactElement } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useCreateCustomer, useCustomers } from "./hooks";
import { FormDialog } from "../../components/FormDialog";
import { orNull } from "../../lib/forms";
import { Empty, LoadMore, PageHeader } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Spinner } from "../../components/ui/Spinner";
import { useDebounced } from "../../lib/debounce";
import { useCan } from "../../lib/entitlements";

/** Customers & vehicles: every customer by name, a page at a time; search narrows the list by
 * name, phone or plate (Decision 95). Or add one. */
export default function Customers(): ReactElement {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const q = useDebounced(query);
  const customers = useCustomers(q);
  const canCreate = useCan("customer:create");
  const [adding, setAdding] = useState(false);
  const create = useCreateCustomer();
  const navigate = useNavigate();

  return (
    <div>
      <PageHeader title="Customers & vehicles" intro="Every customer, by name. Search by name, phone or a vehicle's plate to narrow the list."
        action={canCreate && <Button size="sm" onClick={() => { create.reset(); setAdding(true); }}>New customer</Button>} />
      <div className="space-y-3 px-4 py-3">
        <Input type="search" value={query} className="max-w-md" aria-label="Search customers by name, phone or plate"
          placeholder="Nimal, 077…, CAB-4521" onChange={(e) => { setQuery(e.target.value); setParams(e.target.value ? { q: e.target.value } : {}, { replace: true }); }} />
        {customers.isPending ? <Spinner label={q.trim() ? "Searching" : "Loading customers"} />
          : customers.error ? <Refusal error={customers.error} />
          : customers.data.length === 0 ? <Empty>{q.trim() ? "No customer matches." : "No customers yet."}</Empty> : (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-muted">
                <th scope="col" className="py-1.5 pr-3 font-medium">Name</th>
                <th scope="col" className="py-1.5 pr-3 font-medium">Phone</th>
                <th scope="col" className="hidden py-1.5 font-medium md:table-cell">Email</th>
              </tr></thead>
              <tbody>
                {customers.data.map((c) => (
                  <tr key={c.id} className="border-b border-line hover:bg-raised">
                    <td className="py-2 pr-3"><Link to={`/customers/${c.id}`} className="text-neutral hover:text-fg">{c.name}</Link></td>
                    <td className="py-2 pr-3 font-mono">{c.phone ?? "—"}</td>
                    <td className="hidden py-2 md:table-cell">{c.email ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        <LoadMore list={customers.list} noun="customers" />
      </div>
      {adding && (
        <FormDialog title="New customer" confirm="Add customer" onClose={() => setAdding(false)}
          pending={create.isPending} error={create.error}
          fields={[{ name: "name", label: "Name", required: true }, { name: "phone", label: "Phone", type: "tel" },
            { name: "email", label: "Email", type: "email" }]}
          onSubmit={(v) => create.mutate({ name: v.name, phone: orNull(v.phone), email: orNull(v.email) },
            { onSuccess: (c) => navigate(`/customers/${c.id}`) })} />
      )}
    </div>
  );
}
