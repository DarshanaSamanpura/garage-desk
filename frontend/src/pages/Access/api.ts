// Access administration: groups, people, restrictions and invitations.
//
// DERIVED FROM AGENT.md §10 → Roles and groups and docs/guides/AUTHZ-FRONTEND.md §4–§5.
// Every request goes through apiRequest; capability keys in paths are encoded
// (they contain ":"). The lists themselves are read in hooks.ts, a page at a time.

import { apiRequest } from "../../lib/api";
import type {
  GroupDetail,
  GroupSummary,
  Invitation,
  PrincipalDetail,
  Restriction,
  RestrictionCreate,
} from "../../types/authz";

const enc = encodeURIComponent;
const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export const accessApi = {
  group: (token: string, id: string) => apiRequest<GroupDetail>(`/api/admin/groups/${enc(id)}`, {}, token),
  createGroup: (token: string, name: string, description: string | null) =>
    apiRequest<GroupSummary>("/api/admin/groups", json("POST", { name, description }), token),
  updateGroup: (token: string, id: string, name: string, description: string | null) =>
    apiRequest<GroupSummary>(`/api/admin/groups/${enc(id)}`, json("PATCH", { name, description }), token),
  deleteGroup: (token: string, id: string) =>
    apiRequest<void>(`/api/admin/groups/${enc(id)}`, { method: "DELETE" }, token),
  grant: (token: string, groupId: string, capability: string) =>
    apiRequest<void>(`/api/admin/groups/${enc(groupId)}/capabilities/${enc(capability)}`, { method: "PUT" }, token),
  revoke: (token: string, groupId: string, capability: string) =>
    apiRequest<void>(`/api/admin/groups/${enc(groupId)}/capabilities/${enc(capability)}`, { method: "DELETE" }, token),
  addMember: (token: string, groupId: string, memberId: string) =>
    apiRequest<void>(`/api/admin/groups/${enc(groupId)}/members/${enc(memberId)}`, { method: "PUT" }, token),
  removeMember: (token: string, groupId: string, memberId: string) =>
    apiRequest<void>(`/api/admin/groups/${enc(groupId)}/members/${enc(memberId)}`, { method: "DELETE" }, token),
  principal: (token: string, id: string) =>
    apiRequest<PrincipalDetail>(`/api/admin/principals/${enc(id)}`, {}, token),
  createRestriction: (token: string, body: RestrictionCreate) =>
    apiRequest<Restriction>("/api/admin/restrictions", json("POST", body), token),
  deleteRestriction: (token: string, id: string) =>
    apiRequest<void>(`/api/admin/restrictions/${enc(id)}`, { method: "DELETE" }, token),
  invite: (token: string, email: string) =>
    apiRequest<Invitation>("/api/admin/invitations", json("POST", { email }), token),
  withdraw: (token: string, id: string) =>
    apiRequest<void>(`/api/admin/invitations/${enc(id)}`, { method: "DELETE" }, token),
};
