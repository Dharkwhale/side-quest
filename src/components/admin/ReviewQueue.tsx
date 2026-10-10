"use client";

import { useId, useState } from "react";
import { useToast } from "@/components/candy/Toast";
import { REJECT_REASONS, type AdminSuggestionView, type RejectReason } from "@/lib/api/types";
import { useRejectSuggestion, useSuggestions } from "@/lib/queries/suggestions";
import { AdminDrawer } from "./AdminDrawer";
import { StopEditor, stopEditorTitle, type StopEditorTarget } from "./StopEditor";
import {
  CategoryTag,
  ErrorCard,
  PageHeader,
  SkeletonRows,
  StateCard,
  adminButton,
  adminCard,
} from "./ui";

/** /admin: pending suggestions, each approved through the stop editor or rejected with a reason. */
export function ReviewQueue() {
  const { data, isPending, isError, refetch } = useSuggestions();
  const [editing, setEditing] = useState<StopEditorTarget | null>(null);

  return (
    <>
      <PageHeader
        title="Review queue"
        description="Players suggest places. Only approved stops appear on the quest map and in Create."
      />

      {isPending ? (
        <SkeletonRows label="Loading suggestions" />
      ) : isError ? (
        <ErrorCard what="the review queue" onRetry={() => refetch()} />
      ) : data.length === 0 ? (
        <StateCard icon="🎉" title="Queue is clear" body="New suggestions from players show up here." />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {data.map((suggestion) => (
            <li key={suggestion.id}>
              <SuggestionCard
                suggestion={suggestion}
                onApprove={() => setEditing({ mode: "approve", suggestion })}
              />
            </li>
          ))}
        </ul>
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

function SuggestionCard({
  suggestion,
  onApprove,
}: {
  suggestion: AdminSuggestionView;
  onApprove: () => void;
}) {
  const titleId = useId();
  const toast = useToast();
  const reject = useRejectSuggestion();
  const [rejecting, setRejecting] = useState(false);
  const duplicate = suggestion.duplicateOf;

  function rejectWith(reason: RejectReason) {
    reject.mutate(
      { id: suggestion.id, reason },
      {
        onSuccess: () => toast(`Rejected: ${reason}`),
        onError: () => toast("Couldn’t reject it. Try again."),
      },
    );
  }

  return (
    <article aria-labelledby={titleId} className={`${adminCard} flex h-full flex-col gap-3 p-4`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id={titleId} className="text-lg leading-tight font-bold">
            {suggestion.name}
          </h2>
          <p className="text-sm text-admin-muted">{suggestion.areaName}</p>
        </div>
        <CategoryTag category={suggestion.category} />
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <span className="rounded-full bg-admin-subtle px-2.5 pt-0.5 font-semibold">
          Suggested by @{suggestion.suggester.handle}
        </span>
        <span
          className={`rounded-full px-2.5 pt-0.5 font-semibold ${
            suggestion.hasVisited
              ? "border border-admin-approve text-admin-approve"
              : "border border-admin-border text-admin-muted"
          }`}
        >
          {suggestion.hasVisited ? "✓ Has visited" : "Has not visited"}
        </span>
      </div>

      <p className="text-base italic">“{suggestion.reason}”</p>

      {duplicate && (
        <p className="rounded-admin-sm bg-admin-warn px-3 pt-2 pb-1.5 text-sm font-semibold text-admin-warn-ink">
          <span aria-hidden="true">⚠️ </span>Looks like <b>{duplicate.name}</b>, already a stop
          {duplicate.areaName ? ` in ${duplicate.areaName}` : ""}.
        </p>
      )}

      <div className="mt-auto">
        {rejecting ? (
          <fieldset disabled={reject.isPending}>
            <legend className="mb-2 text-sm font-semibold">Why reject it?</legend>
            <div className="flex flex-wrap gap-2">
              {REJECT_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  className={adminButton.small}
                  onClick={() => rejectWith(reason)}
                >
                  {reason}
                </button>
              ))}
              <button
                type="button"
                className={`${adminButton.small} border-transparent text-admin-muted`}
                onClick={() => setRejecting(false)}
              >
                Cancel
              </button>
            </div>
          </fieldset>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={adminButton.approve} onClick={onApprove}>
              Approve
            </button>
            <button type="button" className={adminButton.reject} onClick={() => setRejecting(true)}>
              Reject
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
