// TanStack Query wrappers for the access screens. Keys sit under ["authz"], so
// one invalidation refreshes them all; every write that can change access is a
// useAccessMutation, which also refreshes entitlements (rule F6). Lists come a
// page at a time (rule F12): a list a person reads is a usePagedList with
// "Load more"; the capability catalog, a lookup and a picker, is read whole.

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { accessApi } from "./api";
import { useAccessMutation } from "../../lib/access";
import { useEveryPage, type WholeList } from "../../lib/everyPage";
import { usePagedList, type PagedList } from "../../lib/paging";
import { isApiError } from "../../lib/api";
import { useAuth } from "../../store/auth";
import type {
  CapabilitySummary,
  GroupDetail,
  GroupSummary,
  Invitation,
  PrincipalDetail,
  RestrictionCreate,
} from "../../types/authz";

export const AUTHZ_KEY = ["authz"] as const;
const REFRESH = { invalidate: [AUTHZ_KEY] };
/** The server answered: asking again gets the same answer. */
const retry = (count: number, err: Error): boolean => !isApiError(err) && count < 2;

function useToken(): string | null {
  return useAuth((s) => s.token);
}

export function useGroups(): PagedList<GroupSummary> {
  return usePagedList<GroupSummary>([...AUTHZ_KEY, "groups"], "/api/admin/groups");
}

export function useGroup(id: string): UseQueryResult<GroupDetail> {
  const token = useToken();
  return useQuery({ queryKey: [...AUTHZ_KEY, "group", id, token], queryFn: () => accessApi.group(token!, id),
    enabled: !!token, retry });
}

/** The whole capability catalog, for the grant picker and the restriction form. */
export function useCapabilities(enabled: boolean): WholeList<CapabilitySummary> {
  return useEveryPage<CapabilitySummary>([...AUTHZ_KEY, "capabilities"], "/api/admin/capabilities", {},
                                         { enabled });
}

export { usePrincipalSearch } from "../../lib/directory";

export function usePrincipal(id: string): UseQueryResult<PrincipalDetail> {
  const token = useToken();
  return useQuery({ queryKey: [...AUTHZ_KEY, "principal", id, token],
    queryFn: () => accessApi.principal(token!, id), enabled: !!token, retry });
}

export function useInvitations(): PagedList<Invitation> {
  return usePagedList<Invitation>([...AUTHZ_KEY, "invitations"], "/api/admin/invitations");
}

export const useCreateGroup = () =>
  useAccessMutation((v: { name: string; description: string | null }, token) =>
    accessApi.createGroup(token, v.name, v.description), REFRESH);

export const useUpdateGroup = (id: string) =>
  useAccessMutation((v: { name: string; description: string | null }, token) =>
    accessApi.updateGroup(token, id, v.name, v.description), REFRESH);

export const useDeleteGroup = (id: string) =>
  useAccessMutation((_: void, token) => accessApi.deleteGroup(token, id), REFRESH);

export const useGrant = (groupId: string) =>
  useAccessMutation((capability: string, token) => accessApi.grant(token, groupId, capability), REFRESH);

export const useRevoke = (groupId: string) =>
  useAccessMutation((capability: string, token) => accessApi.revoke(token, groupId, capability), REFRESH);

export const useAddMember = (groupId: string) =>
  useAccessMutation((memberId: string, token) => accessApi.addMember(token, groupId, memberId), REFRESH);

export const useRemoveMember = (groupId: string) =>
  useAccessMutation((memberId: string, token) => accessApi.removeMember(token, groupId, memberId), REFRESH);

export const useCreateRestriction = () =>
  useAccessMutation((body: RestrictionCreate, token) => accessApi.createRestriction(token, body), REFRESH);

export const useDeleteRestriction = () =>
  useAccessMutation((id: string, token) => accessApi.deleteRestriction(token, id), REFRESH);

export const useInvite = () =>
  useAccessMutation((email: string, token) => accessApi.invite(token, email), REFRESH);

export const useWithdrawInvitation = () =>
  useAccessMutation((id: string, token) => accessApi.withdraw(token, id), REFRESH);
