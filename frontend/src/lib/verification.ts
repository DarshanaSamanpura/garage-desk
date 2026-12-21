// Confirming an invited person's email and joining the company that invited them.
//
// DERIVED FROM AGENT.md §8 (POST /api/me/verify-email, POST /api/verify-email) and
// §10 → Tenancy: multi; docs/reference/AUTHORIZATION.md §3. Not capabilities: they
// serve the person, before they belong to a company.

import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { apiRequest } from "./api";
import { useAuth } from "../store/auth";

/** Email me a link to confirm my address. */
export function useSendVerification(): UseMutationResult<{ sent_to: string }, Error, void> {
  const token = useAuth((s) => s.token);
  return useMutation({
    mutationFn: () => apiRequest<{ sent_to: string }>("/api/me/verify-email", { method: "POST" }, token),
  });
}

/** Use the emailed link's token. Public — the person may not be signed in. */
export function useConfirmEmail(): UseMutationResult<{ email: string }, Error, string> {
  return useMutation({
    mutationFn: (linkToken: string) =>
      apiRequest<{ email: string }>("/api/verify-email", { method: "POST", body: JSON.stringify({ token: linkToken }) }),
  });
}

/**
 * Join the company that invited me, now rather than at the next sign-in. What I
 * may do changes completely, so every query refetches.
 */
export function useJoinInvitedCompany(): UseMutationResult<{ tenant_id: string }, Error, void> {
  const token = useAuth((s) => s.token);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest<{ tenant_id: string }>("/api/me/invitation", { method: "POST" }, token),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
    },
  });
}
