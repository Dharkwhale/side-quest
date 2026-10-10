"use client";

import { useEffect, useId, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CandyButton } from "@/components/candy/CandyButton";
import { Chip } from "@/components/candy/Chip";
import {
  FIELD_CHECK,
  FIELD_CHECKBOX,
  FIELD_ERROR,
  FIELD_INPUT,
  FIELD_LABEL,
} from "@/components/candy/field";
import { SuggestSheet } from "@/components/map/SuggestSheet";
import {
  QUEST_CAP_MAX,
  QUEST_CAP_MIN,
  QUEST_DESCRIPTION_MAX,
  QUEST_SHORT_TEXT_MAX,
  QUEST_TITLE_MAX,
} from "@/lib/api/schemas";
import { QUEST_BUDGETS, type StopView } from "@/lib/api/types";
import { budgetLabel } from "@/lib/format";
import { useStops } from "@/lib/queries/stops";
import { CATEGORIES, type Category } from "@/lib/tokens";
import {
  canPublish,
  publishHint,
  questFormSchema,
  toLocalInput,
  type QuestFormOptions,
  type QuestFormValues,
} from "./questForm";
import { RouteCard } from "./RouteCard";
import { StopPicker } from "./StopPicker";
import { CARD, CARD_TITLE } from "./styles";

export interface QuestBuilderProps {
  /** The route, in order. The parent owns it (the draft store, or Edit's state). */
  stopIds: string[];
  onAddStop: (id: string) => void;
  onRemoveStop: (id: string) => void;
  onMoveStopUp: (index: number) => void;
  /** Stops already on the quest, so archived ones still show on Edit. */
  knownStops?: StopView[];
  defaultValues: QuestFormValues;
  formOptions?: QuestFormOptions;
  /** Called on every change, e.g. to save the draft. */
  onValuesChange?: (values: QuestFormValues) => void;
  submitLabel: string;
  submittingLabel: string;
  /** Resolves to a form-level error message, or nothing on success. */
  onSubmit: (values: QuestFormValues, stopIds: string[]) => Promise<string | void>;
}

/** Your route, Pick stops and Quest details: the Create and Edit screens. */
export function QuestBuilder({
  stopIds,
  onAddStop,
  onRemoveStop,
  onMoveStopUp,
  knownStops = [],
  defaultValues,
  formOptions,
  onValuesChange,
  submitLabel,
  submittingLabel,
  onSubmit,
}: QuestBuilderProps) {
  const id = useId();
  const stops = useStops();
  const [suggestOpen, setSuggestOpen] = useState(false);
  // The earliest time the picker offers; fixed when the form opens.
  const [minTime] = useState(() => toLocalInput(new Date()));

  const {
    control,
    register,
    handleSubmit,
    setError,
    subscribe,
    formState: { errors, isSubmitting },
  } = useForm<QuestFormValues>({
    resolver: zodResolver(questFormSchema(formOptions)),
    defaultValues,
  });
  const [title, category, selfPaced] = useWatch({
    control,
    name: ["title", "category", "selfPaced"],
  });

  useEffect(() => {
    if (!onValuesChange) return;
    return subscribe({
      formState: { values: true },
      callback: ({ values }) => onValuesChange(values),
    });
  }, [subscribe, onValuesChange]);

  const lookup = new Map<string, StopView>(
    [...knownStops, ...(stops.data ?? [])].map((s) => [s.id, s]),
  );
  const route = stopIds.flatMap((stopId) => lookup.get(stopId) ?? []);

  // A saved stop that's gone from the map (archived or deleted) leaves the route.
  useEffect(() => {
    if (!stops.data) return;
    const known = new Set([...knownStops, ...stops.data].map((s) => s.id));
    stopIds.filter((stopId) => !known.has(stopId)).forEach(onRemoveStop);
  }, [stops.data, knownStops, stopIds, onRemoveStop]);

  function toggle(stopId: string) {
    if (stopIds.includes(stopId)) onRemoveStop(stopId);
    else onAddStop(stopId);
  }

  async function submit(values: QuestFormValues) {
    const message = await onSubmit(
      values,
      route.map((s) => s.id),
    );
    if (message) setError("root", { message });
  }

  const ready = canPublish(route.length, title ?? "");
  const errorId = (field: keyof QuestFormValues) => `${id}-${field}-error`;
  const described = (field: keyof QuestFormValues) => (errors[field] ? errorId(field) : undefined);
  const fieldError = (field: keyof QuestFormValues) =>
    errors[field] && (
      <p id={errorId(field)} className={`${FIELD_ERROR} -mt-2 mb-3`}>
        {errors[field].message}
      </p>
    );

  return (
    <>
      <RouteCard
        route={route}
        category={category}
        loading={stops.isPending && route.length < stopIds.length}
        onRemove={onRemoveStop}
        onMoveUp={onMoveStopUp}
      />
      <StopPicker stopIds={stopIds} onToggle={toggle} onSuggest={() => setSuggestOpen(true)} />

      <form noValidate onSubmit={handleSubmit(submit)} className={CARD} aria-labelledby={`${id}-details`}>
        <h2 id={`${id}-details`} className={CARD_TITLE}>
          Quest details
        </h2>

        <label className={`${FIELD_LABEL} mt-2`}>
          Quest name
          <input
            {...register("title")}
            maxLength={QUEST_TITLE_MAX}
            placeholder="e.g. Suya crawl after work"
            autoComplete="off"
            aria-invalid={!!errors.title}
            aria-describedby={described("title")}
            className={FIELD_INPUT}
          />
        </label>
        {fieldError("title")}

        <label className={FIELD_LABEL}>
          What’s the plan?
          <textarea
            {...register("description")}
            rows={2}
            maxLength={QUEST_DESCRIPTION_MAX}
            placeholder="Tell players what to expect"
            aria-invalid={!!errors.description}
            aria-describedby={described("description")}
            className={`${FIELD_INPUT} resize-y`}
          />
        </label>
        {fieldError("description")}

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

        {/* Spots stays narrow so a picked date and time isn't clipped at 390 px. */}
        <div className="grid grid-cols-[1fr_calc(var(--spacing)*22)] gap-2.5">
          <div>
            <label className={FIELD_LABEL}>
              Date and time
              <input
                type="datetime-local"
                {...register("scheduledAt")}
                min={minTime}
                disabled={selfPaced}
                aria-invalid={!!errors.scheduledAt}
                aria-describedby={described("scheduledAt")}
                className={FIELD_INPUT}
              />
            </label>
            {fieldError("scheduledAt")}
          </div>
          <div>
            <label className={FIELD_LABEL}>
              Spots
              <input
                type="number"
                inputMode="numeric"
                {...register("cap")}
                min={QUEST_CAP_MIN}
                max={QUEST_CAP_MAX}
                disabled={selfPaced}
                aria-invalid={!!errors.cap}
                aria-describedby={described("cap")}
                className={FIELD_INPUT}
              />
            </label>
            {fieldError("cap")}
          </div>
        </div>

        <label className={`${FIELD_CHECK} mb-3.5`}>
          <input type="checkbox" {...register("selfPaced")} className={FIELD_CHECKBOX} />
          Self-paced, anyone can play it any day
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className={FIELD_LABEL}>
              Budget per person
              <select
                {...register("budget")}
                aria-invalid={!!errors.budget}
                aria-describedby={described("budget")}
                className={FIELD_INPUT}
              >
                {QUEST_BUDGETS.map((budget) => (
                  <option key={budget} value={budget}>
                    {budgetLabel(budget)}
                  </option>
                ))}
              </select>
            </label>
            {fieldError("budget")}
          </div>
          <div>
            <label className={FIELD_LABEL}>
              Duration
              <input
                {...register("duration")}
                maxLength={QUEST_SHORT_TEXT_MAX}
                placeholder="4 hrs"
                autoComplete="off"
                aria-invalid={!!errors.duration}
                aria-describedby={described("duration")}
                className={FIELD_INPUT}
              />
            </label>
            {fieldError("duration")}
          </div>
        </div>

        <label className={FIELD_LABEL}>
          WhatsApp group link (optional)
          <input
            type="url"
            inputMode="url"
            {...register("whatsappUrl")}
            placeholder="https://chat.whatsapp.com/…"
            autoComplete="off"
            aria-invalid={!!errors.whatsappUrl}
            aria-describedby={described("whatsappUrl")}
            className={FIELD_INPUT}
          />
        </label>
        {fieldError("whatsappUrl")}

        <p role="alert" className={`${FIELD_ERROR} mt-0 mb-2 min-h-[1em] text-center`}>
          {errors.root?.message}
        </p>

        <CandyButton
          type="submit"
          size="big"
          category={category}
          disabled={!ready || isSubmitting}
          aria-describedby={`${id}-hint`}
        >
          {isSubmitting ? submittingLabel : submitLabel}
        </CandyButton>
        <p id={`${id}-hint`} aria-live="polite" className="my-2 text-center font-semibold text-muted">
          {publishHint(route.length, title ?? "")}
        </p>
      </form>

      <SuggestSheet open={suggestOpen} onClose={() => setSuggestOpen(false)} />
    </>
  );
}
