"use client";

import { useToast } from "@/components/candy/Toast";
import { CHECK_IN_XP } from "@/lib/api/schemas";
import type { AdminCheckInView } from "@/lib/api/types";
import { formatQuestDate } from "@/lib/format";
import { useApproveCheckIn, useUnverifiedCheckIns } from "@/lib/queries/admin";
import {
  ErrorCard,
  PageHeader,
  SkeletonRows,
  StateCard,
  adminButton,
  adminCard,
  adminTable,
} from "./ui";

/** /admin/check-ins: "Check in anyway" check-ins waiting for an admin, oldest first. */
export function CheckInsScreen() {
  const { data, isPending, isError, refetch } = useUnverifiedCheckIns();
  const checkIns = [...(data ?? [])].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  return (
    <>
      <PageHeader
        title="Check-ins"
        description={`Players who couldn’t get a GPS fix. Approving one verifies it and pays ${CHECK_IN_XP} XP; the last stop completes the quest.`}
      />
      {isPending ? (
        <SkeletonRows label="Loading check-ins" />
      ) : isError ? (
        <ErrorCard what="check-ins" onRetry={() => refetch()} />
      ) : checkIns.length === 0 ? (
        <StateCard icon="✅" title="Nothing to approve" body="Unverified check-ins from players show up here." />
      ) : (
        <div className={`${adminCard} overflow-x-auto`}>
          <table className={adminTable.table}>
            <thead>
              <tr>
                <th scope="col" className={adminTable.th}>Player</th>
                <th scope="col" className={adminTable.th}>Quest</th>
                <th scope="col" className={adminTable.th}>Stop</th>
                <th scope="col" className={adminTable.th}>Time</th>
                <th scope="col" className={adminTable.th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {checkIns.map((checkIn) => (
                <CheckInRow key={checkIn.id} checkIn={checkIn} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function CheckInRow({ checkIn }: { checkIn: AdminCheckInView }) {
  const toast = useToast();
  const approve = useApproveCheckIn();
  const handle = checkIn.player.handle;

  return (
    <tr>
      <th scope="row" className={`${adminTable.td} font-semibold`}>
        {checkIn.player.name} <span className="font-normal text-admin-muted">@{handle}</span>
      </th>
      <td className={adminTable.td}>{checkIn.questTitle}</td>
      <td className={adminTable.td}>{checkIn.stopName}</td>
      <td className={`${adminTable.td} whitespace-nowrap`}>{formatQuestDate(checkIn.createdAt)}</td>
      <td className={`${adminTable.td} text-right`}>
        <button
          type="button"
          disabled={approve.isPending}
          aria-label={`Approve ${checkIn.player.name} at ${checkIn.stopName}`}
          className={`${adminButton.approve} min-h-9 px-3 text-sm`}
          onClick={() =>
            approve.mutate(checkIn.id, {
              onSuccess: () => toast(`Check-in approved. @${handle} gets ${CHECK_IN_XP} XP`),
              onError: () => toast("Couldn’t approve it. Try again."),
            })
          }
        >
          Approve
        </button>
      </td>
    </tr>
  );
}
