"use client";

import { useId, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useToast } from "@/components/candy/Toast";
import { AREA_NAME_MAX, upsertAreaSchema } from "@/lib/api/schemas";
import { isApiError, type AdminAreaView } from "@/lib/api/types";
import { useAdminAreas, useUpsertArea } from "@/lib/queries/admin";
import { useRegions } from "@/lib/queries/stops";
import { AdminDrawer } from "./AdminDrawer";
import {
  ErrorCard,
  PageHeader,
  SkeletonRows,
  StateCard,
  adminButton,
  adminCard,
  adminField,
  adminLabel,
  adminTable,
} from "./ui";

const areaFormSchema = upsertAreaSchema.omit({ id: true }).extend({
  name: z.string().trim().min(1, "Name the area").max(AREA_NAME_MAX),
  regionApiId: z.coerce.number().int().positive("Pick a region"),
  sortOrder: z.coerce.number().int().min(0, "Sort order can’t be negative"),
});

type AreaFormValues = z.input<typeof areaFormSchema>;
type AreaFormOutput = z.output<typeof areaFormSchema>;

type EditorTarget = { mode: "new" } | { mode: "edit"; area: AdminAreaView };

/** /admin/areas: list, add and edit areas (region + sort order). */
export function AreasScreen() {
  const searchId = useId();
  const { data, isPending, isError, refetch } = useAdminAreas();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<EditorTarget | null>(null);

  const areas = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter(
      (area) =>
        q === "" ||
        area.name.toLowerCase().includes(q) ||
        area.regionName.toLowerCase().includes(q) ||
        area.city.toLowerCase().includes(q),
    );
  }, [data, query]);

  return (
    <>
      <PageHeader
        title="Areas"
        description="Areas sit under a region. Stops pick an area; new ones show up in Create after you save."
        actions={
          <button type="button" className={adminButton.primary} onClick={() => setEditing({ mode: "new" })}>
            + New area
          </button>
        }
      />

      <div className="mb-3 max-w-sm">
        <label htmlFor={searchId} className="sr-only">
          Search areas
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, region or city"
          autoComplete="off"
          className={adminField}
        />
      </div>

      {isPending ? (
        <SkeletonRows label="Loading areas" rows={6} />
      ) : isError ? (
        <ErrorCard what="areas" onRetry={() => refetch()} />
      ) : data.length === 0 ? (
        <StateCard title="No areas yet" body="Add one with New area." />
      ) : areas.length === 0 ? (
        <StateCard title={`No areas match “${query.trim()}”`} body="Try another name, region or city." />
      ) : (
        <div className={`${adminCard} overflow-x-auto`}>
          <table className={adminTable.table}>
            <thead>
              <tr>
                <th scope="col" className={adminTable.th}>
                  Name
                </th>
                <th scope="col" className={adminTable.th}>
                  Region
                </th>
                <th scope="col" className={adminTable.th}>
                  City
                </th>
                <th scope="col" className={adminTable.th}>
                  Sort
                </th>
                <th scope="col" className={adminTable.th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {areas.map((area) => (
                <tr key={area.id}>
                  <th scope="row" className={`${adminTable.td} font-semibold`}>
                    {area.name}
                  </th>
                  <td className={adminTable.td}>{area.regionName}</td>
                  <td className={adminTable.td}>{area.city || "—"}</td>
                  <td className={adminTable.td}>{area.sortOrder}</td>
                  <td className={adminTable.td}>
                    <button
                      type="button"
                      className={adminButton.small}
                      onClick={() => setEditing({ mode: "edit", area })}
                    >
                      Edit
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
        title={editing?.mode === "edit" ? "Edit area" : "New area"}
        onClose={() => setEditing(null)}
      >
        {editing && <AreaEditor target={editing} onDone={() => setEditing(null)} />}
      </AdminDrawer>
    </>
  );
}

function AreaEditor({ target, onDone }: { target: EditorTarget; onDone: () => void }) {
  const id = useId();
  const toast = useToast();
  const upsert = useUpsertArea();
  const regions = useRegions();
  const regionOptions = (regions.data ?? []).filter((r) => r.apiId != null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AreaFormValues, unknown, AreaFormOutput>({
    resolver: zodResolver(areaFormSchema),
    defaultValues:
      target.mode === "edit"
        ? {
            name: target.area.name,
            regionApiId: target.area.regionApiId,
            sortOrder: target.area.sortOrder,
          }
        : {
            name: "",
            // Live + mock both number Mainland as region 1.
            regionApiId: regionOptions[0]?.apiId ?? 1,
            sortOrder: 0,
          },
  });

  async function submit(values: AreaFormOutput) {
    try {
      const area = await upsert.mutateAsync({
        id: target.mode === "edit" ? target.area.id : undefined,
        name: values.name,
        regionApiId: values.regionApiId,
        sortOrder: values.sortOrder,
      });
      toast(target.mode === "edit" ? `Saved ${area.name}` : `${area.name} added`);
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
    <form noValidate onSubmit={handleSubmit(submit)} className="space-y-3.5">
      {errors.root && (
        <p role="alert" className="text-sm font-semibold text-admin-reject">
          {errors.root.message}
        </p>
      )}

      <div>
        <label htmlFor={`${id}-name`} className={adminLabel}>
          Name
        </label>
        <input
          id={`${id}-name`}
          type="text"
          autoComplete="off"
          aria-invalid={!!errors.name}
          className={adminField}
          {...register("name")}
        />
        {errors.name && (
          <p className="mt-1 text-sm font-semibold text-admin-reject">{errors.name.message}</p>
        )}
      </div>

      <div>
        <label htmlFor={`${id}-region`} className={adminLabel}>
          Region
        </label>
        <select
          id={`${id}-region`}
          aria-invalid={!!errors.regionApiId}
          className={adminField}
          {...register("regionApiId")}
        >
          {regionOptions.length === 0 && <option value="">Loading regions…</option>}
          {regionOptions.map((region) => (
            <option key={region.id} value={region.apiId}>
              {region.name}
            </option>
          ))}
        </select>
        {errors.regionApiId && (
          <p className="mt-1 text-sm font-semibold text-admin-reject">{errors.regionApiId.message}</p>
        )}
      </div>

      <div>
        <label htmlFor={`${id}-sort`} className={adminLabel}>
          Sort order
        </label>
        <input
          id={`${id}-sort`}
          type="number"
          min={0}
          step={1}
          aria-invalid={!!errors.sortOrder}
          className={adminField}
          {...register("sortOrder")}
        />
        {errors.sortOrder && (
          <p className="mt-1 text-sm font-semibold text-admin-reject">{errors.sortOrder.message}</p>
        )}
      </div>

      <div className="flex flex-wrap gap-2 pt-2">
        <button type="submit" className={adminButton.primary} disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : target.mode === "edit" ? "Save area" : "Add area"}
        </button>
        <button type="button" className={adminButton.secondary} onClick={onDone} disabled={isSubmitting}>
          Cancel
        </button>
      </div>
    </form>
  );
}
