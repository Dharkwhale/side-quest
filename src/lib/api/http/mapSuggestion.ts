// Map live suggestion rows (POST /suggestions, GET /me.suggestions) onto StopSuggestion.

import { areaId } from "@/lib/tokens";
import type { RejectReason, StopSuggestion, SuggestionStatus } from "@/lib/api/types";
import { REJECT_REASONS } from "@/lib/api/types";
import { asCategory } from "./mapQuest";

/** Wire shape from POST /api/v1/suggestions and GET /me suggestions[]. */
export interface ApiSuggestion {
  id: string;
  name: string;
  area: string;
  category: string;
  reason: string;
  has_visited: boolean;
  status: string;
  reject_reason: string | null;
  stop_id: string | null;
  qp_awarded?: number;
  created_at?: string;
  reviewed_at: string | null;
}

function asSuggestionStatus(value: string): SuggestionStatus {
  if (value === "approved" || value === "rejected" || value === "pending") return value;
  return "pending";
}

function asRejectReason(value: string | null): RejectReason | null {
  if (!value) return null;
  return (REJECT_REASONS as readonly string[]).includes(value)
    ? (value as RejectReason)
    : null;
}

/** Map a live suggestion row. userId is the current player when known. */
export function mapApiSuggestion(row: ApiSuggestion, userId = ""): StopSuggestion {
  return {
    id: row.id,
    userId,
    name: row.name,
    areaId: areaId(row.area),
    category: asCategory(row.category),
    reason: row.reason,
    hasVisited: row.has_visited,
    status: asSuggestionStatus(row.status),
    rejectReason: asRejectReason(row.reject_reason),
    stopId: row.stop_id,
    reviewedBy: null,
    reviewedAt: row.reviewed_at,
  };
}
