"use client";

import { useId, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useToast } from "@/components/candy/Toast";
import {
  AREA_NAME_MAX,
  AREA_NAME_MIN,
  PLACE_SORT_MAX,
  PLACE_SORT_MIN,
  upsertAreaSchema,
} from "@/lib/api/schemas";
import { isApiError, type AdminAreaView } from "@/lib/api/types";
import {
  useAdminAreas,
  useAdminRegions,
  useDeleteArea,
  useUpsertArea,
} from "@/lib/queries/admin";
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

const areaFormSchema = upsertAreaSchema.omit({ id: true }).extend({
  name: z.string().trim().min(AREA_NAME_MIN, "Name the area").max(AREA_NAME_MAX),
  regionApiId: z.coerce.number().int().positive("Pick a region"),
  sortOrder: optionalSort,
});

type AreaFormValues = z.input<typeof areaFormSchema>;
type AreaFormOutput = z.output<typeof areaFormSchema>;

type EditorTarget = { mode: "new" } | { mode: "edit"; area: AdminAreaView };

/** /admin/areas: list, add, edit and delete areas. */
export function AreasScreen() {
  const searchId = useId();
  const toast = useToast();
  const { data, isPending, isError, refetch } = useAdminAreas();
  const remove = useDeleteArea();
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

  async function onDelete(area: AdminAreaView) {
    if (!area.canDelete) return;
    try {
      await remove.mutateAsync(area.id);
      toast(`Deleted ${area.name}`);
    } catch (error) {
      toast(isApiError(error) ? error.message : "Couldn’t delete that area");
    }
  }

  return (
    <>
      <PageHeader
        title="Areas"
        description="Areas sit under a region. Locked areas have a quest today; delete only when empty."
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
              {areas.map((area) => (
                <tr key={area.id}>
                  <th scope="row" className={`${adminTable.td} font-semibold`}>
                    {area.name}
                  </th>
                  <td className={adminTable.td}>{area.regionName}</td>
                  <td className={adminTable.td}>{area.city || "—"}</td>
                  <td className={adminTable.td}>{area.stopCount}</td>
                  <td className={adminTable.td}>{area.sortOrder}</td>
                  <td className={adminTable.td}>
                    {area.locked ? (
                      <span title={area.liveQuests.map((q) => q.title).join(", ")}>Locked</span>
                    ) : (
                      "Open"
                    )}
                  </td>
                  <td className={`${adminTable.td} space-x-2`}>
                    <button
                      type="button"
                      className={adminButton.small}
                      disabled={area.locked}
                      title={
                        area.locked
                          ? `Locked by ${area.liveQuests.map((q) => q.title).join(", ")}`
                          : undefined
                      }
                      onClick={() => setEditing({ mode: "edit", area })}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className={adminButton.small}
                      disabled={!area.canDelete || remove.isPending}
                      title={
                        area.canDelete
                          ? undefined
                          : area.locked
                            ? "Locked while a quest runs today"
                            : "Move stops and clear suggestions first"
                      }
                      onClick={() => onDelete(area)}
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
        title={editing?.mode === "edit" ? "Edit area" : "New area"}
        onClose={() => setEditing(null)}
      >
        {editing && <AreaEditor target={editing} onDone={() => setEditing(null)} />}
      </AdminDrawer>
    </>
  );
}

function AreaEditor({ target, onDone }: { target: EditorTarget; onDone: () => void }) {
  const regionsQuery = useAdminRegions();
  const regions = regionsQuery.data ?? [];

  if (regionsQuery.isPending) {
    return <p className={`${adminFormBody} text-sm text-admin-muted`}>Loading regions…</p>;
  }
  if (regionsQuery.isError || regions.length === 0) {
    return (
      <p role="alert" className={`${adminFormBody} ${adminFormError}`}>
        Couldn’t load regions. Close and try again.
      </p>
    );
  }

  return <AreaEditorForm target={target} regions={regions} onDone={onDone} />;
}

function AreaEditorForm({
  target,
  regions,
  onDone,
}: {
  target: EditorTarget;
  regions: { id: number; name: string }[];
  onDone: () => void;
}) {
  const id = useId();
  const toast = useToast();
  const upsert = useUpsertArea();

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
            regionApiId: regions[0]!.id,
            sortOrder: undefined,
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

        <AdminField label="Region" htmlFor={`${id}-region`}>
          <select
            id={`${id}-region`}
            aria-invalid={!!errors.regionApiId}
            className={adminField}
            {...register("regionApiId")}
          >
            {regions.map((region) => (
              <option key={region.id} value={region.id}>
                {region.name}
              </option>
            ))}
          </select>
          {errors.regionApiId && (
            <p className={`mt-1 ${adminFormError}`}>{errors.regionApiId.message}</p>
          )}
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
          {isSubmitting ? "Saving…" : target.mode === "edit" ? "Save area" : "Add area"}
        </button>
      </div>
    </form>
  );
}
