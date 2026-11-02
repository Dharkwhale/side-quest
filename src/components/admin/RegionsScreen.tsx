"use client";

import { useId, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useToast } from "@/components/candy/Toast";
import {
  PLACE_SORT_MAX,
  PLACE_SORT_MIN,
  REGION_CITY_MAX,
  REGION_ICON_MAX,
  REGION_NAME_MAX,
  REGION_NAME_MIN,
  upsertRegionSchema,
} from "@/lib/api/schemas";
import { isApiError, type AdminRegionView } from "@/lib/api/types";
import { useAdminRegions, useDeleteRegion, useUpsertRegion } from "@/lib/queries/admin";
import { AdminDrawer } from "./AdminDrawer";
import {
  AdminField,
  ErrorCard,
  PageHeader,
  SkeletonRows,
  StateCard,
  adminButton,
  adminCard,
  adminField,
  adminForm,
  adminFormBody,
  adminFormError,
  adminFormFooter,
  adminTable,
} from "./ui";

const optionalSort = z.preprocess(
  (value) => (value === "" || value == null ? undefined : value),
  z.coerce.number().int().min(PLACE_SORT_MIN).max(PLACE_SORT_MAX).optional(),
);

const regionFormSchema = upsertRegionSchema.omit({ id: true }).extend({
  name: z.string().trim().min(REGION_NAME_MIN, "Name the region").max(REGION_NAME_MAX),
  icon: z.string().trim().min(1, "Pick an icon").max(REGION_ICON_MAX),
  city: z.string().trim().min(REGION_NAME_MIN, "Name the city").max(REGION_CITY_MAX),
  sortOrder: optionalSort,
});

type RegionFormValues = z.input<typeof regionFormSchema>;
type RegionFormOutput = z.output<typeof regionFormSchema>;

type EditorTarget = { mode: "new" } | { mode: "edit"; region: AdminRegionView };

/** /admin/regions: list, add, edit and delete regions. */
export function RegionsScreen() {
  const searchId = useId();
  const toast = useToast();
  const { data, isPending, isError, refetch } = useAdminRegions();
  const remove = useDeleteRegion();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<EditorTarget | null>(null);

  const regions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter(
      (region) =>
        q === "" ||
        region.name.toLowerCase().includes(q) ||
        region.city.toLowerCase().includes(q),
    );
  }, [data, query]);

  async function onDelete(region: AdminRegionView) {
    if (!region.canDelete) return;
    try {
      await remove.mutateAsync(region.id);
      toast(`Deleted ${region.name}`);
    } catch (error) {
      toast(isApiError(error) ? error.message : "Couldn’t delete that region");
    }
  }

  return (
    <>
      <PageHeader
        title="Regions"
        description="Regions group areas by city. Locked regions have a quest today; delete only when their areas have no stops."
        actions={
          <button
            type="button"
            className={adminButton.primary}
            onClick={() => setEditing({ mode: "new" })}
          >
            + New region
          </button>
        }
      />

      <div className="mb-3 max-w-sm">
        <label htmlFor={searchId} className="sr-only">
          Search regions
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or city"
          autoComplete="off"
          className={adminField}
        />
      </div>

      {isPending ? (
        <SkeletonRows label="Loading regions" rows={6} />
      ) : isError ? (
        <ErrorCard what="regions" onRetry={() => refetch()} />
      ) : data.length === 0 ? (
        <StateCard title="No regions yet" body="Add one with New region." />
      ) : regions.length === 0 ? (
        <StateCard title={`No regions match “${query.trim()}”`} body="Try another name or city." />
      ) : (
        <div className={`${adminCard} overflow-x-auto`}>
          <table className={adminTable.table}>
            <thead>
              <tr>
                <th scope="col" className={adminTable.th}>
                  Name
                </th>
                <th scope="col" className={adminTable.th}>
                  City
                </th>
                <th scope="col" className={adminTable.th}>
                  Areas
                </th>
                <th scope="col" className={adminTable.th}>
                  Stops
                </th>
                <th scope="col" className={adminTable.th}>
                  Sort
                </th>
                <th scope="col" className={adminTable.th}>
                  Status
                </th>
                <th scope="col" className={adminTable.th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {regions.map((region) => (
                <tr key={region.id}>
                  <th scope="row" className={`${adminTable.td} font-semibold`}>
                    <span aria-hidden="true" className="mr-1.5">
                      {region.icon}
                    </span>
                    {region.name}
                  </th>
                  <td className={adminTable.td}>{region.city}</td>
                  <td className={adminTable.td}>{region.areaCount}</td>
                  <td className={adminTable.td}>{region.stopCount}</td>
                  <td className={adminTable.td}>{region.sortOrder}</td>
                  <td className={adminTable.td}>{region.locked ? "Locked" : "Open"}</td>
                  <td className={`${adminTable.td} space-x-2`}>
                    <button
                      type="button"
                      className={adminButton.small}
                      disabled={region.locked}
                      title={
                        region.locked
                          ? `Locked by ${region.liveQuests.map((q) => q.title).join(", ")}`
                          : undefined
                      }
                      onClick={() => setEditing({ mode: "edit", region })}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className={adminButton.small}
                      disabled={!region.canDelete || remove.isPending}
                      title={
                        region.canDelete
                          ? undefined
                          : region.locked
                            ? "Locked while a quest runs today"
                            : "Move stops out of this region’s areas first"
                      }
                      onClick={() => onDelete(region)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminDrawer
        open={editing !== null}
        title={editing?.mode === "edit" ? "Edit region" : "New region"}
        onClose={() => setEditing(null)}
      >
        {editing && <RegionEditor target={editing} onDone={() => setEditing(null)} />}
      </AdminDrawer>
    </>
  );
}

function RegionEditor({ target, onDone }: { target: EditorTarget; onDone: () => void }) {
  const id = useId();
  const toast = useToast();
  const upsert = useUpsertRegion();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegionFormValues, unknown, RegionFormOutput>({
    resolver: zodResolver(regionFormSchema),
    defaultValues:
      target.mode === "edit"
        ? {
            name: target.region.name,
            icon: target.region.icon,
            city: target.region.city,
            sortOrder: target.region.sortOrder,
          }
        : {
            name: "",
            icon: "🏙️",
            city: "",
            sortOrder: undefined,
          },
  });

  async function submit(values: RegionFormOutput) {
    try {
      const region = await upsert.mutateAsync({
        id: target.mode === "edit" ? target.region.id : undefined,
        name: values.name,
        icon: values.icon,
        city: values.city,
        sortOrder: values.sortOrder,
      });
      toast(target.mode === "edit" ? `Saved ${region.name}` : `${region.name} added`);
      onDone();
    } catch (error) {
      if (isApiError(error) && error.code === "DUPLICATE") {
        setError("name", { message: error.message }, { shouldFocus: true });
      } else if (isApiError(error)) {
        setError("root", { message: error.message });
      } else {
        setError("root", { message: "Something went wrong. Try again." });
      }
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(submit)} className={adminForm}>
      <div className={adminFormBody}>
        {errors.root && (
          <p role="alert" className={adminFormError}>
            {errors.root.message}
          </p>
        )}

        <AdminField label="Name" htmlFor={`${id}-name`}>
          <input
            id={`${id}-name`}
            type="text"
            autoComplete="off"
            aria-invalid={!!errors.name}
            className={adminField}
            {...register("name")}
          />
          {errors.name && <p className={`mt-1 ${adminFormError}`}>{errors.name.message}</p>}
        </AdminField>

        <AdminField label="Icon" htmlFor={`${id}-icon`}>
          <input
            id={`${id}-icon`}
            type="text"
            autoComplete="off"
            aria-invalid={!!errors.icon}
            className={adminField}
            {...register("icon")}
          />
          {errors.icon && <p className={`mt-1 ${adminFormError}`}>{errors.icon.message}</p>}
        </AdminField>

        <AdminField label="City" htmlFor={`${id}-city`}>
          <input
            id={`${id}-city`}
            type="text"
            autoComplete="off"
            aria-invalid={!!errors.city}
            className={adminField}
            {...register("city")}
          />
          {errors.city && <p className={`mt-1 ${adminFormError}`}>{errors.city.message}</p>}
        </AdminField>

        <AdminField label="Sort order" htmlFor={`${id}-sort`}>
          <input
            id={`${id}-sort`}
            type="number"
            min={PLACE_SORT_MIN}
            max={PLACE_SORT_MAX}
            step={1}
            placeholder="Leave blank to append"
            aria-invalid={!!errors.sortOrder}
            className={adminField}
            {...register("sortOrder")}
          />
          {errors.sortOrder && (
            <p className={`mt-1 ${adminFormError}`}>{errors.sortOrder.message}</p>
          )}
        </AdminField>
      </div>

      <div className={adminFormFooter}>
        <button type="button" className={adminButton.secondary} onClick={onDone} disabled={isSubmitting}>
          Cancel
        </button>
        <button type="submit" className={adminButton.primary} disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : target.mode === "edit" ? "Save region" : "Add region"}
        </button>
      </div>
    </form>
  );
}
