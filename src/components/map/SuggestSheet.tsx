"use client";

import { useId } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { CandyButton } from "@/components/candy/CandyButton";
import { Chip } from "@/components/candy/Chip";
import { FIELD_CHECK, FIELD_CHECKBOX, FIELD_ERROR, FIELD_INPUT, FIELD_LABEL } from "@/components/candy/field";
import { Sheet } from "@/components/candy/Sheet";
import { useToast } from "@/components/candy/Toast";
import { requireAuth } from "@/lib/auth/requireAuth";
import {
  MAX_PENDING_SUGGESTIONS,
  SUGGESTION_NAME_MAX,
  SUGGESTION_QP,
  SUGGESTION_REASON_MAX,
  createSuggestionSchema,
} from "@/lib/api/schemas";
import { isApiError } from "@/lib/api/types";
import { useCreateSuggestion } from "@/lib/queries/suggestions";
import { useRegions } from "@/lib/queries/stops";
import { APP_NAME, CATEGORIES, type Category } from "@/lib/tokens";

export interface SuggestSheetProps {
  open: boolean;
  onClose: () => void;
}

type FormInput = z.input<typeof createSuggestionSchema>;
type FormOutput = z.output<typeof createSuggestionSchema>;

const TITLE_ID = "suggest-sheet-title";

export const LIMIT_MESSAGE = `You have ${MAX_PENDING_SUGGESTIONS} suggestions waiting. Try again after they're reviewed.`;
export const SENT_MESSAGE = `Suggestion sent. You get ${SUGGESTION_QP} QP if it's approved`;


/** Suggest a stop, as in the prototype's openSuggest(). */
export function SuggestSheet({ open, onClose }: SuggestSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy={TITLE_ID}>
      {/* Mounted per opening, so each one starts with a blank form. */}
      {open && <SuggestForm onClose={onClose} />}
    </Sheet>
  );
}

function SuggestForm({ onClose }: { onClose: () => void }) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  const create = useCreateSuggestion();
  const regions = useRegions();
  const regionGroups = regions.data ?? [];
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(createSuggestionSchema),
    defaultValues: { name: "", areaId: "", category: "food", reason: "", hasVisited: false },
  });
  const reason = useWatch({ control, name: "reason" }) ?? "";

  async function submit(values: FormOutput) {
    if (!requireAuth(router)) return;
    try {
      await create.mutateAsync(values);
    } catch (error) {
      if (isApiError(error) && error.code === "DUPLICATE") {
        setError("name", { message: error.message }, { shouldFocus: true });
      } else if (isApiError(error) && error.code === "LIMIT_REACHED") {
        setError("root", { message: LIMIT_MESSAGE });
      } else {
        setError("root", { message: "Couldn’t send your suggestion. Try again." });
      }
      return;
    }
    onClose();
    toast(SENT_MESSAGE);
  }

  const described = (field: keyof FormInput, extra?: string) =>
    [errors[field] ? `${id}-${field}-error` : null, extra].filter(Boolean).join(" ") || undefined;

  return (
    <form noValidate onSubmit={handleSubmit(submit)}>
      <h3 id={TITLE_ID} className="text-candy-2xl leading-[1.05] font-extrabold">
        Suggest a stop
      </h3>
      <p className="mt-3 mb-3.5 text-candy-lg leading-[1.4] font-medium">
        Tell the {APP_NAME} team about a real place you’ve been to. If they add it to the map, you
        earn {SUGGESTION_QP} QP and get credit on the stop.
      </p>

      <label className={FIELD_LABEL}>
        Place name
        <input
          {...register("name")}
          maxLength={SUGGESTION_NAME_MAX}
          placeholder="e.g. Jazzhole"
          autoComplete="off"
          aria-invalid={!!errors.name}
          aria-describedby={described("name")}
          className={FIELD_INPUT}
        />
      </label>
      {errors.name && (
        <p id={`${id}-name-error`} className={`${FIELD_ERROR} -mt-2 mb-3`}>
          {errors.name.message}
        </p>
      )}

      <label className={FIELD_LABEL}>
        Area
        <select
          {...register("areaId")}
          aria-invalid={!!errors.areaId}
          aria-describedby={described("areaId")}
          className={FIELD_INPUT}
        >
          <option value="" disabled>
            Choose an area
          </option>
          {regionGroups.map((region) => (
            <optgroup key={region.id} label={region.name}>
              {region.areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {errors.areaId && (
        <p id={`${id}-areaId-error`} className={`${FIELD_ERROR} -mt-2 mb-3`}>
          {errors.areaId.message}
        </p>
      )}

      <div role="group" aria-labelledby={`${id}-type`} className={FIELD_LABEL}>
        <span id={`${id}-type`}>Type</span>
        <Controller
          control={control}
          name="category"
          render={({ field }) => (
            <div className="mt-1.5 flex flex-wrap gap-2">
              {(Object.keys(CATEGORIES) as Category[]).map((key) => (
                <Chip
                  key={key}
                  size="small"
                  category={key}
                  pressed={field.value === key}
                  onClick={() => field.onChange(key)}
                >
                  {CATEGORIES[key].icon} {CATEGORIES[key].label}
                </Chip>
              ))}
            </div>
          )}
        />
      </div>

      <label className={FIELD_LABEL}>
        Why should it be on {APP_NAME}?
        <textarea
          {...register("reason")}
          rows={2}
          maxLength={SUGGESTION_REASON_MAX}
          placeholder="What makes it worth a stop"
          aria-invalid={!!errors.reason}
          aria-describedby={described("reason", `${id}-count`)}
          className={`${FIELD_INPUT} resize-y`}
        />
      </label>
      <div className="-mt-2 mb-3 flex items-start justify-between gap-3">
        <p id={`${id}-reason-error`} className={`${FIELD_ERROR} mt-0`}>
          {errors.reason?.message}
        </p>
        <p
          id={`${id}-count`}
          aria-live="polite"
          className="flex-none text-candy-sm font-bold text-muted"
        >
          {reason.length}/{SUGGESTION_REASON_MAX}
        </p>
      </div>

      <label className={`${FIELD_CHECK} mb-3.5`}>
        <input
          type="checkbox"
          {...register("hasVisited")}
          className={FIELD_CHECKBOX}
        />
        I’ve been here in person
      </label>

      <p role="alert" className={`${FIELD_ERROR} mt-0 mb-2 min-h-[1em]`}>
        {errors.root?.message}
      </p>

      <CandyButton type="submit" variant="gold" size="big" disabled={isSubmitting}>
        {isSubmitting ? "Sending…" : "Send for review"}
      </CandyButton>
      <CandyButton variant="ghost" size="big" className="mt-2.5" onClick={onClose}>
        Cancel
      </CandyButton>
    </form>
  );
}
