import { useQuery } from "@tanstack/react-query";
import { getApiClient } from "@/lib/api/client";
import { queryKeys } from "./keys";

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
