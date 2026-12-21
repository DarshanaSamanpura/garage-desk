// Columns the garage's services read and shape, per resource — offered as
// suggestions in the restriction form so a typo does not silently match nothing
// (AUTHZ-FRONTEND.md rule 7). DERIVED FROM the tables in
// backend/agent/migrations/project/ and backend/agent/garage_groups.py (what each
// group hides). The server stores any name it is given; these only help.

export const KNOWN_COLUMNS: Record<string, readonly string[]> = {
  customer: ["garage", "name", "phone", "email", "address"],
  vehicle: ["garage", "registration", "make", "model"],
  job: ["garage", "status", "assigned_to"],
  estimate: ["garage", "status", "amount", "discount_pct"],
  stock: ["garage", "cost_price", "sell_price", "on_hand"],
  supplier: ["terms", "email"],
  purchase_order: ["garage", "status"],
  invoice: ["garage", "total", "due_on"],
  supplier_bill: ["garage", "total"],
  cashup: ["garage"],
};

export function columnsFor(resource: string): readonly string[] {
  return KNOWN_COLUMNS[resource] ?? [];
}
