import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiClient } from "@/lib/api/client";
import type {
  ApproveSuggestionInput,
  CreateSuggestionInput,
  RejectReason,
} from "@/lib/api/types";
import { queryKeys } from "./keys";

/** Admin review queue: pending suggestions with duplicate hints. */
export function useSuggestions() {
  return useQuery({
    queryKey: queryKeys.admin.suggestions,
    queryFn: () => getApiClient().getSuggestions(),
  });
}

export function useCreateSuggestion() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateSuggestionInput) => getApiClient().createSuggestion(input),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.me }),
        client.invalidateQueries({ queryKey: queryKeys.admin.suggestions }),
      ]),
  });
}

export function useApproveSuggestion() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ApproveSuggestionInput }) =>
      getApiClient().approveSuggestion(id, input),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.admin.suggestions }),
        client.invalidateQueries({ queryKey: queryKeys.admin.stops }),
        client.invalidateQueries({ queryKey: queryKeys.stops.all }),
        client.invalidateQueries({ queryKey: queryKeys.me }),
      ]),
  });
}

export function useRejectSuggestion() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: RejectReason }) =>
      getApiClient().rejectSuggestion(id, reason),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.admin.suggestions }),
        client.invalidateQueries({ queryKey: queryKeys.me }),
      ]),
  });
}
