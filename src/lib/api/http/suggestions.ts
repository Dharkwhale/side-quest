import type { Category } from "@/lib/tokens";
import { ApiError, type CreateSuggestionInput, type StopSuggestion } from "@/lib/api/types";
import { liveRequest } from "./request";
import { mapApiSuggestion, type ApiSuggestion } from "./mapSuggestion";
import { fetchRegions } from "./stops";

/** App token → API category (photo is "photography" on the wire). */
const API_CATEGORY: Partial<Record<Category, string>> = {
  photo: "photography",
};

function apiCategory(category: Category): string {
  return API_CATEGORY[category] ?? category;
}

/** Resolve the form's slug area id to the live numeric area_id. */
export async function resolveAreaApiId(areaSlug: string): Promise<number> {
  const regions = await fetchRegions();
  for (const region of regions) {
    const area = region.areas.find((a) => a.id === areaSlug);
    if (area?.apiId != null) return area.apiId;
  }
  throw new ApiError("VALIDATION", "Choose an area");
}

/** Build POST /api/v1/suggestions JSON. */
export function toApiCreateSuggestionBody(
  input: CreateSuggestionInput,
  areaApiId: number,
): Record<string, unknown> {
  return {
    name: input.name,
    category: apiCategory(input.category),
    area_id: areaApiId,
    reason: input.reason,
    has_visited: input.hasVisited,
  };
}

/** POST /api/v1/suggestions — suggest a stop. */
export async function createSuggestion(input: CreateSuggestionInput): Promise<StopSuggestion> {
  const areaApiId = await resolveAreaApiId(input.areaId);
  const res = await liveRequest("/api/v1/suggestions", {
    method: "POST",
    json: toApiCreateSuggestionBody(input, areaApiId),
  });
  const body = (await res.json()) as ApiSuggestion;
  return mapApiSuggestion(body);
}
