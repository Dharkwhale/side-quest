"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useState, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useToast } from "@/components/candy/Toast";
import { PARTNER_PERK_MAX, STOP_NAME_MAX, STOP_TIP_MAX, SUGGESTION_QP } from "@/lib/api/schemas";
import { isApiError, type AdminSuggestionView, type StopView } from "@/lib/api/types";
import { useUpsertStop } from "@/lib/queries/admin";
import { useApproveSuggestion } from "@/lib/queries/suggestions";
import { useRegions } from "@/lib/queries/stops";
import { APP_NAME, CATEGORIES, STOP_ICONS, type Category } from "@/lib/tokens";
import {
  emptyStop,
  fromStop,
  fromSuggestion,
  parseMapsLink,
  stopFormSchema,
  toApproveInput,
  toUpsertInput,
  type StopFormInput,
  type StopFormOutput,
} from "./stopForm";
import { adminButton, adminField, adminLabel } from "./ui";

export type StopEditorTarget =
  | { mode: "approve"; suggestion: AdminSuggestionView }
  | { mode: "edit"; stop: StopView }
  | { mode: "new" };

export function stopEditorTitle(target: StopEditorTarget): string {
  if (target.mode === "approve") return "Approve suggestion";
  return target.mode === "edit" ? "Edit stop" : "New stop";
}

const ERROR = "mt-1 text-sm font-semibold text-admin-reject";
const HINT = "mt-1 text-sm text-admin-muted";

function defaults(target: StopEditorTarget): StopFormInput {
  if (target.mode === "approve") return fromSuggestion(target.suggestion);
  return target.mode === "edit" ? fromStop(target.stop) : emptyStop();
}

/**
 * One form for approving a suggestion, editing a stop and adding one. Approve
 * keeps the suggestion's area and category: the approve API only takes the
 * name, tip, icon and coordinates. Fix those later from Stops → Edit.
 */
export function StopEditor({ target, onDone }: { target: StopEditorTarget; onDone: () => void }) {
  const id = useId();
  const toast = useToast();
  const approve = useApproveSuggestion();
  const upsert = useUpsertStop();
  const regions = useRegions();
  const regionGroups = regions.data ?? [];
  const isApprove = target.mode === "approve";

  const {
    control,
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<StopFormInput, unknown, StopFormOutput>({
    resolver: zodResolver(stopFormSchema),
    defaultValues: defaults(target),
  });
  const tip = useWatch({ control, name: "tip" }) ?? "";
  const isPartner = useWatch({ control, name: "isPartner" });

  const [mapsLink, setMapsLink] = useState("");
  const [linkStatus, setLinkStatus] = useState<"filled" | "none" | null>(null);

  function readLink(text: string) {
    setMapsLink(text);
    if (text.trim() === "") return setLinkStatus(null);
    const coords = parseMapsLink(text);
    if (!coords) return setLinkStatus("none");
    setValue("lat", String(coords.lat), { shouldValidate: true, shouldDirty: true });
    setValue("lng", String(coords.lng), { shouldValidate: true, shouldDirty: true });
    setLinkStatus("filled");
  }

  async function submit(values: StopFormOutput) {
    try {
      if (target.mode === "approve") {
        const { suggestion } = target;
        const stop = await approve.mutateAsync({ id: suggestion.id, input: toApproveInput(values) });
        toast(`${stop.name} is now a stop. @${suggestion.suggester.handle} gets ${SUGGESTION_QP} QP`);
      } else {
        const existing = target.mode === "edit" ? target.stop : undefined;
        const stop = await upsert.mutateAsync(toUpsertInput(values, existing));
        toast(existing ? `Saved ${stop.name}` : `${stop.name} added to the map`);
      }
    } catch (error) {
      if (isApiError(error) && error.code === "DUPLICATE") {
        setError("name", { message: error.message }, { shouldFocus: true });
      } else if (isApiError(error) && (error.code === "VALIDATION" || error.code === "CONFLICT")) {
        setError("root", { message: error.message });
      } else {
        setError("root", { message: "Couldn’t save the stop. Try again." });
      }
      return;
    }
    onDone();
  }

  const errorId = (field: string) => `${id}-${field}-error`;
  const fieldError = (field: keyof StopFormInput) =>
    errors[field] && (
      <p id={errorId(field)} className={ERROR}>
        {errors[field].message}
      </p>
    );
  const a11y = (field: keyof StopFormInput, hint?: string) => ({
    "aria-invalid": !!errors[field],
    "aria-describedby": [errors[field] ? errorId(field) : null, hint].filter(Boolean).join(" ") || undefined,
  });

  return (
    <form noValidate onSubmit={handleSubmit(submit)} className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
        {isApprove && (
          <p className="text-base text-admin-muted">
            Suggested by @{target.suggestion.suggester.handle}. Saving adds it to the map and pays
            them {SUGGESTION_QP} QP.
          </p>
        )}

        <Field label="Name" htmlFor={`${id}-name`}>
          <input
            id={`${id}-name`}
            {...register("name")}
            maxLength={STOP_NAME_MAX}
            autoComplete="off"
            className={adminField}
            {...a11y("name")}
          />
          {fieldError("name")}
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          {isApprove ? (
            <>
              <Field label="Area" htmlFor={`${id}-area`}>
                <input id={`${id}-area`} readOnly value={target.suggestion.areaName} className={adminField} />
              </Field>
              <Field label="Category" htmlFor={`${id}-category`}>
                <input
                  id={`${id}-category`}
                  readOnly
                  value={CATEGORIES[target.suggestion.category].label}
                  className={adminField}
                />
              </Field>
            </>
          ) : (
            <>
              <Field label="Area" htmlFor={`${id}-area`}>
                <select id={`${id}-area`} {...register("areaId")} className={adminField} {...a11y("areaId")}>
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
                {fieldError("areaId")}
              </Field>
              <Field label="Category" htmlFor={`${id}-category`}>
                <select id={`${id}-category`} {...register("category")} className={adminField}>
                  {(Object.keys(CATEGORIES) as Category[]).map((key) => (
                    <option key={key} value={key}>
                      {CATEGORIES[key].label}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          )}
        </div>

        <fieldset>
          <legend className={adminLabel}>Map icon</legend>
          <Controller
            control={control}
            name="icon"
            render={({ field }) => (
              <div className="grid grid-cols-8 gap-1.5">
                {STOP_ICONS.map((icon) => (
                  <button
                    key={icon}
                    type="button"
                    aria-label={`Icon ${icon}`}
                    aria-pressed={field.value === icon}
                    onClick={() => field.onChange(icon)}
                    className="grid aspect-square min-h-11 place-items-center rounded-admin-sm border border-admin-border bg-admin-surface text-2xl hover:bg-admin-subtle aria-pressed:border-2 aria-pressed:border-admin-primary aria-pressed:bg-admin-subtle"
                  >
                    {icon}
                  </button>
                ))}
              </div>
            )}
          />
          {fieldError("icon")}
        </fieldset>

        <Field label="Tip" htmlFor={`${id}-tip`}>
          <textarea
            id={`${id}-tip`}
            {...register("tip")}
            rows={3}
            maxLength={STOP_TIP_MAX}
            className={`${adminField} py-2`}
            {...a11y("tip", `${id}-tip-count`)}
          />
          <div className="flex justify-between gap-2">
            {fieldError("tip") ?? <span />}
            <p id={`${id}-tip-count`} className={HINT}>
              {tip.length}/{STOP_TIP_MAX}
            </p>
          </div>
        </Field>

        <Field label="Paste Google Maps link" htmlFor={`${id}-maps`}>
          <input
            id={`${id}-maps`}
            type="url"
            inputMode="url"
            value={mapsLink}
            onChange={(e) => readLink(e.target.value)}
            placeholder="https://maps.google.com/?q=6.45,3.39"
            autoComplete="off"
            aria-describedby={`${id}-maps-status`}
            className={adminField}
          />
          <p
            id={`${id}-maps-status`}
            aria-live="polite"
            className={linkStatus === "none" ? ERROR : HINT}
          >
            {linkStatus === "filled" && "✓ Latitude and longitude filled from the link."}
            {linkStatus === "none" && "No coordinates found in that link. Open the place in Google Maps and copy the full link."}
            {linkStatus === null && "Fills the latitude and longitude below."}
          </p>
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Latitude" htmlFor={`${id}-lat`}>
            <input
              id={`${id}-lat`}
              {...register("lat")}
              inputMode="decimal"
              autoComplete="off"
              placeholder="6.4541"
              className={adminField}
              {...a11y("lat")}
            />
            {fieldError("lat")}
          </Field>
          <Field label="Longitude" htmlFor={`${id}-lng`}>
            <input
              id={`${id}-lng`}
              {...register("lng")}
              inputMode="decimal"
              autoComplete="off"
              placeholder="3.3947"
              className={adminField}
              {...a11y("lng")}
            />
            {fieldError("lng")}
          </Field>
        </div>

        {!isApprove && (
          <div className="flex flex-col gap-3">
            <label className="flex min-h-11 items-center gap-2.5 text-base font-semibold">
              <input type="checkbox" {...register("isPartner")} className="size-5 accent-admin-primary" />
              Partner stop
            </label>
            {isPartner && (
              <Field label="Partner perk" htmlFor={`${id}-perk`}>
                <input
                  id={`${id}-perk`}
                  {...register("partnerPerk")}
                  maxLength={PARTNER_PERK_MAX}
                  placeholder={`e.g. 10% off for ${APP_NAME} players`}
                  className={adminField}
                  {...a11y("partnerPerk")}
                />
                {fieldError("partnerPerk")}
              </Field>
            )}
          </div>
        )}

        {errors.root && (
          <p role="alert" className={ERROR}>
            {errors.root.message}
          </p>
        )}
      </div>

      <div className="flex flex-none justify-end gap-2 border-t border-admin-border px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))]">
        <button type="button" className={adminButton.secondary} onClick={onDone}>
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className={isApprove ? adminButton.approve : adminButton.primary}
        >
          {isSubmitting ? "Saving…" : isApprove ? "Approve and add stop" : "Save stop"}
        </button>
      </div>
    </form>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className={adminLabel}>
        {label}
      </label>
      {children}
    </div>
  );
}
