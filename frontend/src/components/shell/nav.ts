// The left navigation: each entry shows only when the seat holds the capability
// its page lists with (AGENT.md §8; the reviewed design's "Each entry appears only
// when the seat holds the capability behind it"). A courtesy — the server checks
// every call again.

import { useCan } from "../../lib/entitlements";

export interface NavItem {
  label: string;
  to: string;
}

export interface NavSection {
  /** Null for the unlabelled top section. */
  title: string | null;
  items: NavItem[];
}

export function useNavSections(): NavSection[] {
  const jobs = useCan("job:list");
  const tablet = useCan("job:record_work");
  const bookings = useCan("booking:list");
  const customers = useCan("customer:list");
  const labour = useCan("labour:list");
  const stock = useCan("stock:read");
  const requests = useCan("part_request:list");
  const orders = useCan("purchase_order:list");
  const suppliers = useCan("supplier:list");
  const invoices = useCan("invoice:list");
  const cashups = useCan("cashup:list");
  const bills = useCan("supplier_bill:list");
  const messages = useCan("customer_message:list");
  const reports = useCan("report:garage_summary");
  const groups = useCan("authz_group:list");
  const people = useCan("authz_principal:list");
  const invitations = useCan("authz_invitation:list");
  const chart = useCan("org_chart:read");
  const agents = useCan("org_agent:list");
  const map = useCan("org_process:read_map");
  const bottlenecks = useCan("org_process:read_bottlenecks");
  const spend = useCan("org_agent:read_spend");

  const sections: { title: string | null; items: (NavItem | false)[] }[] = [
    { title: null, items: [{ label: "Home", to: "/" }] },
    {
      title: "Workshop",
      items: [
        jobs && { label: "Job board", to: "/jobs" },
        jobs && tablet && { label: "Workshop tablet", to: "/workshop" },
        bookings && { label: "Bookings", to: "/bookings" },
        customers && { label: "Customers & vehicles", to: "/customers" },
        labour && { label: "Labour list", to: "/labour" },
        messages && { label: "Messages", to: "/customer-messages" },
      ],
    },
    {
      title: "Parts",
      items: [
        requests && { label: "Part requests", to: "/part-requests" },
        stock && { label: "Stock", to: "/stock" },
        orders && { label: "Purchase orders", to: "/purchase-orders" },
        suppliers && { label: "Suppliers", to: "/suppliers" },
      ],
    },
    {
      title: "Money",
      items: [
        invoices && { label: "Invoices & receivables", to: "/invoices" },
        cashups && { label: "Cash-up", to: "/cashups" },
        bills && { label: "Supplier bills", to: "/supplier-bills" },
        reports && { label: "Reports", to: "/reports" },
      ],
    },
    {
      title: "Organisation",
      items: [
        chart && { label: "Org chart", to: "/org/chart" },
        agents && { label: "My agents", to: "/agents" },
        map && { label: "How work moves", to: "/process/map" },
        bottlenecks && { label: "Bottlenecks", to: "/process/bottlenecks" },
        spend && { label: "Spend", to: "/org/spend" },
      ],
    },
    {
      title: "Access",
      items: [
        groups && { label: "Groups", to: "/admin/groups" },
        people && { label: "People", to: "/admin/people" },
        invitations && { label: "Invitations", to: "/admin/invitations" },
      ],
    },
    { title: "You", items: [{ label: "My access", to: "/me/access" }] },
  ];
  return sections
    .map((s) => ({ title: s.title, items: s.items.filter((i): i is NavItem => i !== false) }))
    .filter((s) => s.items.length > 0);
}
