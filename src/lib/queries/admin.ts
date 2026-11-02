import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiClient } from "@/lib/api/client";
import type { UpsertAreaInput, UpsertStopInput } from "@/lib/api/types";
import { queryKeys } from "./keys";

export function useAdminStops() {
  return useQuery({
    queryKey: queryKeys.admin.stops,
    queryFn: () => getApiClient().getAdminStops(),
  });
}

export function useUpsertStop() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: UpsertStopInput) => getApiClient().upsertStop(input),
    // Stop names, icons and partner flags show up inside quests too.
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.admin.stops }),
        client.invalidateQueries({ queryKey: queryKeys.stops.all }),
        client.invalidateQueries({ queryKey: queryKeys.quests.all }),
      ]),
  });
}

export function useAdminAreas() {
  return useQuery({
    queryKey: queryKeys.admin.areas,
    queryFn: () => getApiClient().getAdminAreas(),
  });
}

export function useUpsertArea() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: UpsertAreaInput) => getApiClient().upsertArea(input),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.admin.areas }),
        client.invalidateQueries({ queryKey: queryKeys.regions }),
        client.invalidateQueries({ queryKey: queryKeys.stops.all }),
      ]),
  });
}

export function useAdminQuests() {
  return useQuery({
    queryKey: queryKeys.admin.quests,
    queryFn: () => getApiClient().getAdminQuests(),
  });
}

export function useSetQuestHidden() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, hidden }: { id: string; hidden: boolean }) =>
      getApiClient().setQuestHidden(id, hidden),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.admin.quests }),
        client.invalidateQueries({ queryKey: queryKeys.quests.all }),
        client.invalidateQueries({ queryKey: queryKeys.stops.all }),
        client.invalidateQueries({ queryKey: queryKeys.me }),
      ]),
  });
}

export function useUnverifiedCheckIns() {
  return useQuery({
    queryKey: queryKeys.admin.checkIns,
    queryFn: () => getApiClient().getUnverifiedCheckIns(),
  });
}

export function useApproveCheckIn() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => getApiClient().approveCheckIn(id),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.admin.checkIns }),
        client.invalidateQueries({ queryKey: queryKeys.quests.all }),
        client.invalidateQueries({ queryKey: queryKeys.me }),
      ]),
  });
}
