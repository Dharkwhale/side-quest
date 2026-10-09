import { useQuery } from "@tanstack/react-query";
import { getApiClient } from "@/lib/api/client";
import { queryKeys } from "./keys";

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: () => getApiClient().getMe(),
  });
}
