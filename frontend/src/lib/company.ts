// The signed-in person's company and its garages by name (GET /api/me/company,
// Decision 82) — for the top bar, and for choosing a garage where a
// company-wide seat must say which one.

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest, isApiError } from "./api";
import { useAuth } from "../store/auth";
import type { Company } from "../types/garage";

export function useCompany(): UseQueryResult<Company> {
  const token = useAuth((s) => s.token);
  return useQuery({
    queryKey: ["company", token],
    queryFn: () => apiRequest<Company>("/api/me/company", {}, token),
    enabled: !!token,
    staleTime: Infinity,
    retry: (count: number, err: Error) => !isApiError(err) && count < 2,
  });
}
