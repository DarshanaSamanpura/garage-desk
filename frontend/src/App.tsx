import { Navigate, Route, Routes } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "./lib/api";
import { useAuth } from "./store/auth";
import { RequireCapability } from "./components/RequireCapability";
import { SeatGate } from "./components/SeatGate";
import { AppShell } from "./components/shell/AppShell";
import Chat from "./pages/Chat";
import Login from "./pages/Login";
import Register from "./pages/Register";
import VerifyEmail from "./pages/VerifyEmail";
import Home from "./pages/Home/Home";
import Inbox from "./pages/Inbox/Inbox";
import Messages from "./pages/Messages/Messages";
import Reports from "./pages/Reports/Reports";
import BillReview from "./pages/Money/BillReview";
import CashUp from "./pages/Money/CashUp";
import DocumentReview from "./pages/Money/DocumentReview";
import InvoiceDetail from "./pages/Money/InvoiceDetail";
import Invoices from "./pages/Money/Invoices";
import SupplierBills from "./pages/Money/SupplierBills";
import PartRequests from "./pages/Parts/PartRequests";
import PurchaseOrderDetail from "./pages/Parts/PurchaseOrderDetail";
import PurchaseOrders from "./pages/Parts/PurchaseOrders";
import Stock from "./pages/Parts/Stock";
import Suppliers from "./pages/Parts/Suppliers";
import Bookings from "./pages/Workshop/Bookings";
import CustomerDetail from "./pages/Workshop/CustomerDetail";
import Customers from "./pages/Workshop/Customers";
import Labour from "./pages/Workshop/Labour";
import JobBoard from "./pages/Workshop/JobBoard";
import JobCard from "./pages/Workshop/JobCard";
import Tablet from "./pages/Workshop/Tablet";
import VehicleDetail from "./pages/Workshop/VehicleDetail";
import OrgChart from "./pages/Org/OrgChart";
import AgentSeatPage from "./pages/Agents/AgentSeatPage";
import MyAgents from "./pages/Agents/MyAgents";
import SetupConversation from "./pages/Agents/SetupConversation";
import TalkToAgent from "./pages/Agents/TalkToAgent";
import Bottlenecks from "./pages/Process/Bottlenecks";
import CaseView from "./pages/Process/CaseView";
import ProcessMap from "./pages/Process/ProcessMap";
import Spend from "./pages/Process/Spend";
import GroupDetail from "./pages/Access/GroupDetail";
import Groups from "./pages/Access/Groups";
import Invitations from "./pages/Access/Invitations";
import MyAccess from "./pages/Access/MyAccess";
import People from "./pages/Access/People";
import PersonDetail from "./pages/Access/PersonDetail";

export default function App() {
  // Health probe also tells us whether the agent is single or per-user mode.
  // The frontend renders the auth surface only when the backend asks for it.
  const health = useQuery({
    queryKey: ["health"],
    queryFn: api.health,
    retry: 1,
  });

  if (health.isLoading) {
    return <Splash text="Connecting..." />;
  }
  if (health.isError || !health.data) {
    return <Splash text="Backend unreachable. Is the agent running?" />;
  }

  if (health.data.fabric_strategy !== "per-user") {
    return (
      <Routes>
        <Route path="/" element={<Chat health={health.data} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  // Per-user mode: Garage Desk (AGENT.md §8). Signed-in screens share the shell,
  // inside the auth guard and the seat gate (rule F7).
  return (
    <Routes>
      <Route element={<RequireAuth><SeatGate><AppShell /></SeatGate></RequireAuth>}>
        <Route path="/" element={<Home />} />
        <Route path="/me/access" element={<MyAccess />} />
        <Route path="/jobs" element={<RequireCapability capability="job:list"><JobBoard /></RequireCapability>} />
        <Route path="/jobs/:jobId" element={<RequireCapability capability="job:read"><JobCard /></RequireCapability>} />
        <Route path="/workshop" element={<RequireCapability capability="job:list"><Tablet /></RequireCapability>} />
        <Route path="/workshop/:jobId" element={<RequireCapability capability="job:read"><Tablet /></RequireCapability>} />
        <Route path="/bookings" element={<RequireCapability capability="booking:list"><Bookings /></RequireCapability>} />
        <Route path="/customers" element={<RequireCapability capability="customer:list"><Customers /></RequireCapability>} />
        <Route path="/customers/:customerId" element={
          <RequireCapability capability="customer:read"><CustomerDetail /></RequireCapability>} />
        <Route path="/vehicles/:vehicleId" element={
          <RequireCapability capability="vehicle:read"><VehicleDetail /></RequireCapability>} />
        <Route path="/labour" element={<RequireCapability capability="labour:list"><Labour /></RequireCapability>} />
        <Route path="/stock" element={<RequireCapability capability="stock:read"><Stock /></RequireCapability>} />
        <Route path="/part-requests" element={
          <RequireCapability capability="part_request:list"><PartRequests /></RequireCapability>} />
        <Route path="/purchase-orders" element={
          <RequireCapability capability="purchase_order:list"><PurchaseOrders /></RequireCapability>} />
        <Route path="/purchase-orders/:orderId" element={
          <RequireCapability capability="purchase_order:read"><PurchaseOrderDetail /></RequireCapability>} />
        <Route path="/suppliers" element={<RequireCapability capability="supplier:list"><Suppliers /></RequireCapability>} />
        <Route path="/invoices" element={<RequireCapability capability="invoice:list"><Invoices /></RequireCapability>} />
        <Route path="/invoices/:invoiceId" element={
          <RequireCapability capability="invoice:read"><InvoiceDetail /></RequireCapability>} />
        <Route path="/cashups" element={<RequireCapability capability="cashup:list"><CashUp /></RequireCapability>} />
        <Route path="/supplier-bills" element={
          <RequireCapability capability="supplier_bill:list"><SupplierBills /></RequireCapability>} />
        <Route path="/supplier-bills/documents/:documentId" element={
          <RequireCapability capability="supplier_bill:list_documents"><DocumentReview /></RequireCapability>} />
        <Route path="/supplier-bills/new" element={
          <RequireCapability capability="supplier_bill:enter"><BillReview /></RequireCapability>} />
        <Route path="/customer-messages" element={<RequireCapability capability="customer_message:list"><Messages /></RequireCapability>} />
        <Route path="/reports" element={<RequireCapability capability="report:garage_summary"><Reports /></RequireCapability>} />
        <Route path="/inbox" element={
          <RequireCapability capability="inbox:list"><Inbox /></RequireCapability>} />
        <Route path="/inbox/:itemId" element={
          <RequireCapability capability="inbox:read"><Inbox /></RequireCapability>} />
        <Route path="/org/chart" element={
          <RequireCapability capability="org_chart:read"><OrgChart /></RequireCapability>} />
        <Route path="/agents" element={
          <RequireCapability capability="org_agent:list"><MyAgents /></RequireCapability>} />
        <Route path="/agents/:seatId" element={
          <RequireCapability capability="org_agent:read"><AgentSeatPage /></RequireCapability>} />
        <Route path="/agents/:seatId/talk" element={
          <RequireCapability capability="org_agent:chat"><TalkToAgent /></RequireCapability>} />
        <Route path="/agents/:seatId/setup" element={
          <RequireCapability capability="org_agent:converse"><SetupConversation /></RequireCapability>} />
        <Route path="/org/spend" element={
          <RequireCapability capability="org_agent:read_spend"><Spend /></RequireCapability>} />
        <Route path="/process/map" element={
          <RequireCapability capability="org_process:read_map"><ProcessMap /></RequireCapability>} />
        <Route path="/process/bottlenecks" element={
          <RequireCapability capability="org_process:read_bottlenecks"><Bottlenecks /></RequireCapability>} />
        <Route path="/process/cases/:caseRef" element={
          <RequireCapability capability="org_process:read_case"><CaseView /></RequireCapability>} />
        <Route path="/admin/groups" element={
          <RequireCapability capability="authz_group:list"><Groups /></RequireCapability>} />
        <Route path="/admin/groups/:groupId" element={
          <RequireCapability capability="authz_group:read"><GroupDetail /></RequireCapability>} />
        <Route path="/admin/people" element={
          <RequireCapability capability="authz_principal:list"><People /></RequireCapability>} />
        <Route path="/admin/people/:principalId" element={
          <RequireCapability capability="authz_principal:read"><PersonDetail /></RequireCapability>} />
        <Route path="/admin/invitations" element={
          <RequireCapability capability="authz_invitation:list"><Invitations /></RequireCapability>} />
      </Route>
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function Splash({ text }: { text: string }) {
  return (
    <div className="h-full flex items-center justify-center text-sm text-muted">
      {text}
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactElement }) {
  const token = useAuth((s) => s.token);
  if (!token) return <Navigate to="/login" replace />;
  return children;
}
