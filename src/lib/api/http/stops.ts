import type { RegionGroup, StopDetail, StopView } from "@/lib/api/types";
import { liveRequest } from "./request";
import {
  mapApiRegion,
  mapApiStop,
  mapApiStopDetail,
  type ApiRegion,
  type ApiStopDetail,
  type ApiStopListItem,
} from "./mapStop";

/** GET /api/v1/regions */
export async function fetchRegions(): Promise<RegionGroup[]> {
  const res = await liveRequest("/api/v1/regions");
  const body = (await res.json()) as ApiRegion[];
  return body
    .map(mapApiRegion)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/** GET /api/v1/stops — live stops only. */
export async function fetchStops(): Promise<StopView[]> {
  const res = await liveRequest("/api/v1/stops");
  const body = (await res.json()) as ApiStopListItem[];
  return body.map((stop) => mapApiStop(stop, "live"));
}

/** GET /api/v1/stops/:id */
export async function fetchStop(id: string): Promise<StopDetail> {
  const res = await liveRequest(`/api/v1/stops/${encodeURIComponent(id)}`);
  const body = (await res.json()) as ApiStopDetail;
  return mapApiStopDetail(body);
}
