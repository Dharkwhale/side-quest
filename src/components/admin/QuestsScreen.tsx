"use client";

import Link from "next/link";
import { useToast } from "@/components/candy/Toast";
import type { AdminQuestView } from "@/lib/api/types";
import { formatQuestDate } from "@/lib/format";
import { useAdminQuests, useSetQuestHidden } from "@/lib/queries/admin";
import {
  CategoryTag,
  ErrorCard,
  PageHeader,
  SkeletonRows,
  StateCard,
  adminButton,
  adminCard,
  adminTable,
} from "./ui";

/** /admin/quests: every quest, hidden included, newest first, with a Hide toggle. */
export function QuestsScreen() {
  const { data, isPending, isError, refetch } = useAdminQuests();
  const quests = [...(data ?? [])].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return (
    <>
      <PageHeader title="Quests" description="Hidden quests drop out of Discover and stop details for players. Their players keep them in My quests. Invite-only quests never list there; they open by link." />
      {isPending ? (
        <SkeletonRows label="Loading quests" rows={6} />
      ) : isError ? (
        <ErrorCard what="quests" onRetry={() => refetch()} />
      ) : quests.length === 0 ? (
        <StateCard title="No quests yet" body="Quests players publish show up here." />
      ) : (
        <div className={`${adminCard} overflow-x-auto`}>
          <table className={adminTable.table}>
            <thead>
              <tr>
                <th scope="col" className={adminTable.th}>Title</th>
                <th scope="col" className={adminTable.th}>Creator</th>
                <th scope="col" className={adminTable.th}>Date</th>
                <th scope="col" className={`${adminTable.th} text-right`}>Players</th>
                <th scope="col" className={adminTable.th}>Visibility</th>
                <th scope="col" className={adminTable.th}>Hidden</th>
              </tr>
            </thead>
            <tbody>
              {quests.map((quest) => (
                <QuestRow key={quest.id} quest={quest} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function QuestRow({ quest }: { quest: AdminQuestView }) {
  const toast = useToast();
  const setHidden = useSetQuestHidden();

  function toggle() {
    const hidden = !quest.hidden;
    setHidden.mutate(
      { id: quest.id, hidden },
      {
        onSuccess: () => toast(hidden ? `${quest.title} is hidden` : `${quest.title} is visible again`),
        onError: () => toast(`Couldn’t update ${quest.title}. Try again.`),
      },
    );
  }

  return (
    <tr className={quest.hidden ? "text-admin-muted" : undefined}>
      <th scope="row" className={`${adminTable.td} font-semibold`}>
        <div className="flex flex-col items-start gap-1">
          <Link href={`/quests/${quest.id}`} className="underline-offset-2 hover:underline">
            {quest.title}
          </Link>
          <CategoryTag category={quest.category} />
        </div>
      </th>
      <td className={adminTable.td}>@{quest.creator.handle}</td>
      <td className={adminTable.td}>{quest.scheduledAt ? formatQuestDate(quest.scheduledAt) : "Self-paced"}</td>
      <td className={`${adminTable.td} text-right tabular-nums`}>{quest.playerCount}</td>
      <td className={adminTable.td}>{quest.visibility === "invite_only" ? "Invite only" : "Public"}</td>
      <td className={adminTable.td}>
        <button
          type="button"
          aria-pressed={quest.hidden}
          aria-label={`Hide ${quest.title}`}
          disabled={setHidden.isPending}
          onClick={toggle}
          className={adminButton.toggle}
        >
          {quest.hidden ? "Hidden" : "Visible"}
        </button>
      </td>
    </tr>
  );
}
