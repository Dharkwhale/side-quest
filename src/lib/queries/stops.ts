import { useQuery } from "@tanstack/react-query";
import { getApiClient } from "@/lib/api/client";
import { regionGroupsFromTokens } from "@/lib/api/http/mapStop";
import { queryKeys } from "./keys";

export function useRegions() {
  return useQuery({
    queryKey: queryKeys.regions,
    queryFn: () => getApiClient().getRegions(),
    // Keep dropdowns usable while the request settles / fails.
    placeholderData: regionGroupsFromTokens(),
  });
}

export function useStops() {
  return useQuery({
    queryKey: queryKeys.stops.list(),
    queryFn: () => getApiClient().getStops(),
  });
}

export function useStop(id: string) {
  return useQuery({
    queryKey: queryKeys.stops.detail(id),
    queryFn: () => getApiClient().getStop(id),
  });
}
