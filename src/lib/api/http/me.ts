import type { MeResponse } from "@/lib/api/types";
import { liveRequest } from "./request";
import { mapApiMe, type ApiMeResponse } from "./mapMe";

/** GET /api/v1/me — profile, XP/QP, my quests, my suggestions. */
export async function fetchMe(): Promise<MeResponse> {
  const res = await liveRequest("/api/v1/me");
  const body = (await res.json()) as ApiMeResponse;
  return mapApiMe(body);
}
