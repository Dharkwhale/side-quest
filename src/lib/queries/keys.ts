// Every TanStack Query key in the app. Mutations invalidate by prefix, so
// nest keys under their resource: ["quests"] covers every list and detail.

import type { QuestsFilter } from "@/lib/api/types";

export const queryKeys = {
  quests: {
    all: ["quests"] as const,
    lists: () => ["quests", "list"] as const,
    list: (filter: QuestsFilter = {}) => ["quests", "list", filter] as const,
    detail: (id: string) => ["quests", "detail", id] as const,
  },
  regions: ["regions"] as const,
  stops: {
    all: ["stops"] as const,
    list: () => ["stops", "list"] as const,
    detail: (id: string) => ["stops", "detail", id] as const,
  },
  me: ["me"] as const,
  admin: {
    all: ["admin"] as const,
    suggestions: ["admin", "suggestions"] as const,
    stops: ["admin", "stops"] as const,
    areas: ["admin", "areas"] as const,
    regions: ["admin", "regions"] as const,
    quests: ["admin", "quests"] as const,
    checkIns: ["admin", "check-ins"] as const,
  },
};
