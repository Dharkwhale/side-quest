"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useToast } from "@/components/candy/Toast";
import {
  CHECK_IN_RADIUS_MAX,
  CHECK_IN_RADIUS_MIN,
  MAX_ACCURACY_MAX,
  MAX_ACCURACY_MIN,
  PARTNER_PERK_MAX,
  STOP_NAME_MAX,
  STOP_TIP_MAX,
  SUGGESTION_QP,
} from "@/lib/api/schemas";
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
import {
  AdminField,
  adminButton,
  adminField,
  adminForm,
  adminFormBody,
  adminFormError,
  adminFormFooter,
  adminLabel,
} from "./ui";

export type StopEditorTarget =
  | { mode: "approve"; suggestion: AdminSuggestionView }
  | { mode: "edit"; stop: StopView }
  | { mode: "new" };

export function stopEditorTitle(target: StopEditorTarget): string {
  if (target.mode === "approve") return "Approve suggestion";
  return target.mode === "edit" ? "Edit stop" : "New stop";
}

const ERROR = `mt-1 ${adminFormError}`;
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
    <form noValidate onSubmit={handleSubmit(submit)} className={adminForm}>
      <div className={adminFormBody}>
        {isApprove && (
          <p className="text-base text-admin-muted">
            Suggested by @{target.suggestion.suggester.handle}. Saving adds it to the map and pays
            them {SUGGESTION_QP} QP.
          </p>
        )}

        <AdminField label="Name" htmlFor={`${id}-name`}>
          <input
            id={`${id}-name`}
            {...register("name")}
            maxLength={STOP_NAME_MAX}
            autoComplete="off"
            className={adminField}
            {...a11y("name")}
          />
          {fieldError("name")}
        </AdminField>

        <div className="grid gap-4 sm:grid-cols-2">
          {isApprove ? (
            <>
              <AdminField label="Area" htmlFor={`${id}-area`}>
                <input id={`${id}-area`} readOnly value={target.suggestion.areaName} className={adminField} />
              </AdminField>
              <AdminField label="Category" htmlFor={`${id}-category`}>
                <input
                  id={`${id}-category`}
                  readOnly
                  value={CATEGORIES[target.suggestion.category].label}
                  className={adminField}
                />
              </AdminField>
            </>
          ) : (
            <>
              <AdminField label="Area" htmlFor={`${id}-area`}>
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
              </AdminField>
              <AdminField label="Category" htmlFor={`${id}-category`}>
                <select id={`${id}-category`} {...register("category")} className={adminField}>
                  {(Object.keys(CATEGORIES) as Category[]).map((key) => (
                    <option key={key} value={key}>
                      {CATEGORIES[key].label}
                    </option>
                  ))}
                </select>
              </AdminField>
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

        <AdminField label="Tip" htmlFor={`${id}-tip`}>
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
        </AdminField>

        <AdminField label="Paste Google Maps link" htmlFor={`${id}-maps`}>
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
        </AdminField>

        <div className="grid grid-cols-2 gap-4">
          <AdminField label="Latitude" htmlFor={`${id}-lat`}>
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
          </AdminField>
          <AdminField label="Longitude" htmlFor={`${id}-lng`}>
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
          </AdminField>
        </div>

        {!isApprove && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <AdminField label="Check-in radius (m)" htmlFor={`${id}-radius`}>
                <input
                  id={`${id}-radius`}
                  type="number"
                  inputMode="numeric"
                  min={CHECK_IN_RADIUS_MIN}
                  max={CHECK_IN_RADIUS_MAX}
                  step={1}
                  placeholder="200"
                  autoComplete="off"
                  className={adminField}
                  {...register("checkInRadiusM")}
                  {...a11y("checkInRadiusM", `${id}-gps-hint`)}
                />
                {fieldError("checkInRadiusM")}
              </AdminField>
              <AdminField label="Max GPS accuracy (m)" htmlFor={`${id}-accuracy`}>
                <input
                  id={`${id}-accuracy`}
                  type="number"
                  inputMode="numeric"
                  min={MAX_ACCURACY_MIN}
                  max={MAX_ACCURACY_MAX}
                  step={1}
                  placeholder="100"
                  autoComplete="off"
                  className={adminField}
                  {...register("maxAccuracyM")}
                  {...a11y("maxAccuracyM", `${id}-gps-hint`)}
                />
                {fieldError("maxAccuracyM")}
              </AdminField>
            </div>
            <p id={`${id}-gps-hint`} className={HINT}>
              Leave blank for the defaults (200 m / 100 m). Looser limits help stops indoors,
              like malls, where GPS is vague.
            </p>

            <div className="flex flex-col gap-3">
              <label className="flex min-h-11 items-center gap-2.5 text-base font-semibold">
                <input type="checkbox" {...register("isPartner")} className="size-5 accent-admin-primary" />
                Partner stop
              </label>
              {isPartner && (
                <AdminField label="Partner perk" htmlFor={`${id}-perk`}>
                  <input
                    id={`${id}-perk`}
                    {...register("partnerPerk")}
                    maxLength={PARTNER_PERK_MAX}
                    placeholder={`e.g. 10% off for ${APP_NAME} players`}
                    className={adminField}
                    {...a11y("partnerPerk")}
                  />
                  {fieldError("partnerPerk")}
                </AdminField>
              )}
            </div>
          </>
        )}

        {errors.root && (
          <p role="alert" className={ERROR}>
            {errors.root.message}
          </p>
        )}
      </div>

      <div className={adminFormFooter}>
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
