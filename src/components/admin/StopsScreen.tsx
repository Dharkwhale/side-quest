"use client";

import { Fragment, useId, useMemo, useState } from "react";
import { useToast } from "@/components/candy/Toast";
import { PARTNER_PERK_MAX } from "@/lib/api/schemas";
import type { StopView, UpsertStopInput } from "@/lib/api/types";
import { useAdminStops, useUpsertStop } from "@/lib/queries/admin";
import { APP_NAME } from "@/lib/tokens";
import { AdminDrawer } from "./AdminDrawer";
import { StopEditor, stopEditorTitle, type StopEditorTarget } from "./StopEditor";
import { stopPatch } from "./stopForm";
import {
  CategoryTag,
  ErrorCard,
  PageHeader,
  SkeletonRows,
  StateCard,
  adminButton,
  adminCard,
  adminField,
  adminTable,
} from "./ui";

/** Case-insensitive match on the stop or area name. */
export function matchesStop(stop: Pick<StopView, "name" | "areaName">, query: string): boolean {
  const q = query.trim().toLowerCase();
  return q === "" || stop.name.toLowerCase().includes(q) || stop.areaName.toLowerCase().includes(q);
}

/** /admin/stops: every stop, archived included, with edit, archive and partner controls. */
export function StopsScreen() {
  const searchId = useId();
  const { data, isPending, isError, refetch } = useAdminStops();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<StopEditorTarget | null>(null);

  const stops = useMemo(
    () =>
      (data ?? [])
        .filter((s) => matchesStop(s, query))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [data, query],
  );

  return (
    <>
      <PageHeader
        title="Stops"
        description="Archived stops are hidden from Create but stay in existing quests."
        actions={
          <button type="button" className={adminButton.primary} onClick={() => setEditing({ mode: "new" })}>
            + New stop
          </button>
        }
      />

      <div className="mb-3 max-w-sm">
        <label htmlFor={searchId} className="sr-only">
          Search stops
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or area"
          autoComplete="off"
          className={adminField}
        />
      </div>

      {isPending ? (
        <SkeletonRows label="Loading stops" rows={6} />
      ) : isError ? (
        <ErrorCard what="stops" onRetry={() => refetch()} />
      ) : data.length === 0 ? (
        <StateCard title="No stops yet" body="Add one with New stop, or approve a suggestion." />
      ) : stops.length === 0 ? (
        <StateCard title={`No stops match “${query.trim()}”`} body="Try another name or area." />
      ) : (
        <div className={`${adminCard} overflow-x-auto`}>
          <table className={adminTable.table}>
            <thead>
              <tr>
                <th scope="col" className={adminTable.th}>Name</th>
                <th scope="col" className={adminTable.th}>Area</th>
                <th scope="col" className={adminTable.th}>Category</th>
                <th scope="col" className={adminTable.th}>Credit</th>
                <th scope="col" className={adminTable.th}>Partner</th>
                <th scope="col" className={adminTable.th}>Status</th>
                <th scope="col" className={adminTable.th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {stops.map((stop) => (
                <StopRow key={stop.id} stop={stop} onEdit={() => setEditing({ mode: "edit", stop })} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminDrawer
        open={editing !== null}
        title={editing ? stopEditorTitle(editing) : ""}
        onClose={() => setEditing(null)}
      >
        {editing && <StopEditor target={editing} onDone={() => setEditing(null)} />}
      </AdminDrawer>
    </>
  );
}

function StopRow({ stop, onEdit }: { stop: StopView; onEdit: () => void }) {
  const toast = useToast();
  const upsert = useUpsertStop();
  const [perkOpen, setPerkOpen] = useState(false);
  const archived = stop.status === "archived";

  function save(changes: Partial<UpsertStopInput>, message: string, onSaved?: () => void) {
    upsert.mutate(stopPatch(stop, changes), {
      onSuccess: () => {
        toast(message);
        onSaved?.();
      },
      onError: () => toast(`Couldn’t update ${stop.name}. Try again.`),
    });
  }

  function togglePartner() {
    if (stop.isPartner) {
      save({ isPartner: false, partnerPerk: null }, `${stop.name} is no longer a partner`);
    } else {
      setPerkOpen((open) => !open);
    }
  }

  return (
    <Fragment>
      <tr className={archived ? "text-admin-muted" : undefined}>
        <th scope="row" className={`${adminTable.td} font-semibold`}>
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="text-lg">
              {stop.icon}
            </span>
            {stop.name}
          </span>
        </th>
        <td className={adminTable.td}>{stop.areaName}</td>
        <td className={adminTable.td}>
          <CategoryTag category={stop.category} />
        </td>
        <td className={adminTable.td}>
          {stop.discoveredByHandle ? `@${stop.discoveredByHandle}` : APP_NAME}
        </td>
        <td className={adminTable.td}>
          <button
            type="button"
            aria-pressed={stop.isPartner || perkOpen}
            aria-label={`Partner: ${stop.name}`}
            disabled={upsert.isPending}
            onClick={togglePartner}
            className={adminButton.toggle}
          >
            {stop.isPartner ? "💎 Partner" : "Partner"}
          </button>
          {stop.isPartner && stop.partnerPerk && (
            <p className="mt-1 max-w-48 text-xs whitespace-normal text-admin-muted">{stop.partnerPerk}</p>
          )}
        </td>
        <td className={adminTable.td}>
          <span
            className={`rounded-full px-2 pt-0.5 text-xs font-bold ${
              archived ? "bg-admin-subtle text-admin-muted" : "border border-admin-approve text-admin-approve"
            }`}
          >
            {archived ? "Archived" : "Live"}
          </span>
        </td>
        <td className={adminTable.td}>
          <div className="flex justify-end gap-2">
            <button type="button" className={adminButton.small} onClick={onEdit} aria-label={`Edit ${stop.name}`}>
              Edit
            </button>
            <button
              type="button"
              className={adminButton.small}
              disabled={upsert.isPending}
              aria-label={`${archived ? "Restore" : "Archive"} ${stop.name}`}
              onClick={() =>
                save(
                  { status: archived ? "live" : "archived" },
                  archived ? `${stop.name} is live again` : `${stop.name} archived`,
                )
              }
            >
              {archived ? "Restore" : "Archive"}
            </button>
          </div>
        </td>
      </tr>
      {perkOpen && !stop.isPartner && (
        <tr>
          <td colSpan={7} className={`${adminTable.td} bg-admin-subtle`}>
            <PerkForm
              stopName={stop.name}
              pending={upsert.isPending}
              onCancel={() => setPerkOpen(false)}
              onSave={(perk) =>
                save({ isPartner: true, partnerPerk: perk }, `${stop.name} is now a partner`, () =>
                  setPerkOpen(false),
                )
              }
            />
          </td>
        </tr>
      )}
    </Fragment>
  );
}

function PerkForm({
  stopName,
  pending,
  onSave,
  onCancel,
}: {
  stopName: string;
  pending: boolean;
  onSave: (perk: string) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [perk, setPerk] = useState("");
  const [error, setError] = useState(false);

  return (
    <form
      noValidate
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const value = perk.trim();
        if (value === "") return setError(true);
        onSave(value);
      }}
    >
      <div className="min-w-60 flex-1">
        <label htmlFor={id} className="mb-1 block text-sm font-semibold">
          Partner perk for {stopName}
        </label>
        <input
          id={id}
          autoFocus
          value={perk}
          maxLength={PARTNER_PERK_MAX}
          onChange={(e) => {
            setPerk(e.target.value);
            setError(false);
          }}
          placeholder={`e.g. 10% off for ${APP_NAME} players`}
          aria-invalid={error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={adminField}
        />
        {error && (
          <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-admin-reject">
            Add the partner perk
          </p>
        )}
      </div>
      <button type="submit" className={adminButton.primary} disabled={pending}>
        Save partner
      </button>
      <button type="button" className={adminButton.secondary} onClick={onCancel}>
        Cancel
      </button>
    </form>
  );
}
