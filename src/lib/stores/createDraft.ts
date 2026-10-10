// The Create quest draft, persisted so a refresh doesn't lose it (PRD:
// Create quest). The quest map's "Use in a new quest" adds stops here;
// the Create screen reads and edits the rest.

import { z } from "zod";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { categorySchema, QUEST_STOPS_MAX } from "@/lib/api/schemas";
import {
  QUEST_BUDGETS,
  QUEST_VISIBILITIES,
  type QuestBudget,
  type QuestVisibility,
} from "@/lib/api/types";
import type { Category } from "@/lib/tokens";

export const CREATE_DRAFT_KEY = "sq-create-draft";

export interface CreateDraftFields {
  /** Route order; at most QUEST_STOPS_MAX, no repeats. */
  stopIds: string[];
  title: string;
  description: string;
  category: Category;
  /** A datetime-local value; "" while unset. Ignored when selfPaced. */
  scheduledAt: string;
  selfPaced: boolean;
  /** null means no player limit. */
  cap: number | null;
  budget: QuestBudget;
  duration: string;
  whatsappUrl: string;
  visibility: QuestVisibility;
}

export type AddStopResult = "added" | "exists" | "full";

/** Every field the details form edits; the route has its own actions. */
export type DraftDetails = Omit<CreateDraftFields, "stopIds">;

export interface CreateDraftState extends CreateDraftFields {
  setFields: (patch: Partial<DraftDetails>) => void;
  addStop: (id: string) => AddStopResult;
  removeStop: (id: string) => void;
  /** Swaps the stop at index with the one before it. */
  moveStopUp: (index: number) => void;
  reset: () => void;
}

export const EMPTY_DRAFT: CreateDraftFields = {
  stopIds: [],
  title: "",
  description: "",
  category: "food",
  scheduledAt: "",
  selfPaced: false,
  cap: null,
  budget: "flexible",
  duration: "",
  whatsappUrl: "",
  visibility: "public",
};

// localStorage is user-editable, so the stored draft is parsed, not trusted.
const storedDraftSchema = z.object({
  stopIds: z.array(z.string().min(1)).max(QUEST_STOPS_MAX),
  title: z.string(),
  description: z.string(),
  category: categorySchema,
  scheduledAt: z.string(),
  selfPaced: z.boolean(),
  cap: z.number().int().nullable(),
  // Drafts from before the budget bands held free text; that falls back too.
  budget: z.enum(QUEST_BUDGETS).catch("flexible"),
  duration: z.string(),
  whatsappUrl: z.string(),
  // Drafts saved before visibility existed fall back instead of being dropped.
  visibility: z.enum(QUEST_VISIBILITIES).catch("public"),
}) satisfies z.ZodType<CreateDraftFields>;

/** The data part of the draft, without the actions. */
export function draftFields(state: CreateDraftFields): CreateDraftFields {
  const fields = {} as Record<keyof CreateDraftFields, unknown>;
  for (const key of Object.keys(EMPTY_DRAFT) as (keyof CreateDraftFields)[]) {
    fields[key] = state[key];
  }
  return fields as CreateDraftFields;
}

export const useCreateDraft = create<CreateDraftState>()(
  persist(
    (set, get) => ({
      ...EMPTY_DRAFT,
      setFields: (patch) => set(patch),
      addStop: (id) => {
        const { stopIds } = get();
        if (stopIds.includes(id)) return "exists";
        if (stopIds.length >= QUEST_STOPS_MAX) return "full";
        set({ stopIds: [...stopIds, id] });
        return "added";
      },
      removeStop: (id) => set({ stopIds: get().stopIds.filter((s) => s !== id) }),
      moveStopUp: (index) => {
        const stopIds = [...get().stopIds];
        if (index <= 0 || index >= stopIds.length) return;
        [stopIds[index - 1], stopIds[index]] = [stopIds[index], stopIds[index - 1]];
        set({ stopIds });
      },
      reset: () => set({ ...EMPTY_DRAFT }),
    }),
    {
      name: CREATE_DRAFT_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state): CreateDraftFields => draftFields(state),
      merge: (persisted, current) => {
        const parsed = storedDraftSchema.safeParse(persisted);
        if (!parsed.success) return current;
        // Repeats would break the route; keep the first of each.
        return { ...current, ...parsed.data, stopIds: [...new Set(parsed.data.stopIds)] };
      },
    },
  ),
);
