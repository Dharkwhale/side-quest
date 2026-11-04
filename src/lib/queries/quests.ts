import { useEffect, useRef } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { getApiClient } from "@/lib/api/client";
import {
  isApiError,
  type CheckInInput,
  type CreateQuestInput,
  type MeResponse,
  type MyQuestStatus,
  type QuestDetail,
  type QuestListItem,
  type QuestsFilter,
  type UpdateQuestInput,
} from "@/lib/api/types";
import { useAuthHydrated, useAuthSession } from "@/lib/auth/session";
import { queryKeys } from "./keys";

export function useQuests(filter: QuestsFilter = {}) {
  return useQuery({
    queryKey: queryKeys.quests.list(filter),
    queryFn: () => getApiClient().getQuests(filter),
  });
}

/**
 * Quest detail includes my_status, so we must not fetch as a guest while the
 * JWT is still loading from localStorage (that shows Join waitlist on a full
 * quest the player already joined). Refetch when the session identity changes.
 */
export function useQuest(id: string) {
  const client = useQueryClient();
  const hydrated = useAuthHydrated();
  const authKey = useAuthSession(
    (s) => `${s.token}|${s.userId}|${s.cookieSession ? "1" : "0"}`,
  );
  const prevAuth = useRef<string | null>(null);

  const query = useQuery({
    queryKey: queryKeys.quests.detail(id),
    queryFn: () => getApiClient().getQuest(id),
    enabled: hydrated && id.length > 0,
    // An API error (a bad id, a hidden quest) won't change on retry.
    retry: (failures, error) => !isApiError(error) && failures < 1,
  });

  useEffect(() => {
    if (!hydrated || !id) return;
    if (prevAuth.current === null) {
      prevAuth.current = authKey;
      return;
    }
    if (prevAuth.current === authKey) return;
    prevAuth.current = authKey;
    void client.invalidateQueries({ queryKey: queryKeys.quests.detail(id) });
  }, [hydrated, authKey, id, client]);

  return query;
}

/** Anything that shows quests: feeds, details, stop details, me, admin lists. */
function invalidateQuests(client: QueryClient) {
  return Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.quests.all }),
    client.invalidateQueries({ queryKey: queryKeys.stops.all }),
    client.invalidateQueries({ queryKey: queryKeys.me }),
    client.invalidateQueries({ queryKey: queryKeys.admin.quests }),
  ]);
}

export function useCreateQuest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateQuestInput) => getApiClient().createQuest(input),
    onSuccess: (quest) => {
      client.setQueryData(queryKeys.quests.detail(quest.id), quest);
      // Lead "Created by you" straight away; the refetch below confirms it.
      client.setQueryData<MeResponse>(
        queryKeys.me,
        (me) => me && { ...me, createdQuests: [quest, ...me.createdQuests] },
      );
      return invalidateQuests(client);
    },
  });
}

export function useUpdateQuest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateQuestInput }) =>
      getApiClient().updateQuest(id, input),
    onSuccess: (quest) => {
      client.setQueryData(queryKeys.quests.detail(quest.id), quest);
      return invalidateQuests(client);
    },
  });
}

export function useDeleteQuest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => getApiClient().deleteQuest(id),
    onSuccess: (_, id) => {
      client.removeQueries({ queryKey: queryKeys.quests.detail(id) });
      // Drop it from cached lists now, so no screen shows a card that 404s
      // while the refetch below is in flight.
      const without = (list: QuestListItem[]) => list.filter((quest) => quest.id !== id);
      client.setQueriesData<QuestListItem[]>(
        { queryKey: queryKeys.quests.lists() },
        (list) => list && without(list),
      );
      client.setQueryData<MeResponse>(
        queryKeys.me,
        (me) =>
          me && {
            ...me,
            createdQuests: without(me.createdQuests),
            joinedQuests: without(me.joinedQuests),
          },
      );
      return invalidateQuests(client);
    },
  });
}

// -- Join and leave: optimistic, rolled back on error -----------------------

type Snapshot = Array<[QueryKey, unknown]>;

function withStatus<T extends QuestListItem>(quest: T, next: MyQuestStatus): T {
  const was = quest.myStatus === "joined" ? 1 : 0;
  const now = next === "joined" ? 1 : 0;
  return { ...quest, myStatus: next, playerCount: quest.playerCount + now - was };
}

/** Patches every cached copy of one quest and returns what to restore. */
async function patchQuest(
  client: QueryClient,
  id: string,
  nextStatus: (quest: QuestListItem) => MyQuestStatus,
): Promise<Snapshot> {
  await client.cancelQueries({ queryKey: queryKeys.quests.all });
  const snapshot: Snapshot = client.getQueriesData({ queryKey: queryKeys.quests.all });

  client.setQueriesData<QuestListItem[]>({ queryKey: queryKeys.quests.lists() }, (list) =>
    list?.map((quest) => (quest.id === id ? withStatus(quest, nextStatus(quest)) : quest)),
  );
  client.setQueryData<QuestDetail>(queryKeys.quests.detail(id), (quest) => {
    if (!quest) return quest;
    const next = nextStatus(quest);
    // The group link is only for joined players; it arrives with the refetch.
    return { ...withStatus(quest, next), whatsappUrl: next === "joined" ? quest.whatsappUrl : null };
  });
  return snapshot;
}

function restore(client: QueryClient, snapshot: Snapshot | undefined) {
  snapshot?.forEach(([key, data]) => client.setQueryData(key, data));
}

const isFull = (quest: QuestListItem) => quest.cap !== null && quest.playerCount >= quest.cap;

export function useJoinQuest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, waitlist }: { id: string; waitlist?: boolean }) =>
      getApiClient().joinQuest(id, { waitlist }),
    onMutate: ({ id, waitlist }) =>
      patchQuest(client, id, (quest) => {
        if (quest.myStatus !== "none") return quest.myStatus;
        if (!isFull(quest)) return "joined";
        // Full without consent to the waitlist: the server will refuse.
        return waitlist ? "waitlist" : "none";
      }),
    onSuccess: (quest) => client.setQueryData(queryKeys.quests.detail(quest.id), quest),
    onError: (_error, _vars, snapshot) => restore(client, snapshot),
    onSettled: () => invalidateQuests(client),
  });
}

export function useLeaveQuest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => getApiClient().leaveQuest(id),
    onMutate: (id) => patchQuest(client, id, () => "none"),
    onSuccess: (quest) => client.setQueryData(queryKeys.quests.detail(quest.id), quest),
    onError: (_error, _id, snapshot) => restore(client, snapshot),
    onSettled: () => invalidateQuests(client),
  });
}

/** Joined player taps Start on the route map. */
export function useStartQuest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => getApiClient().startQuest(id),
    onSuccess: (quest) => client.setQueryData(queryKeys.quests.detail(quest.id), quest),
    onSettled: () => invalidateQuests(client),
  });
}

export function useCheckIn() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ questId, input }: { questId: string; input: CheckInInput }) =>
      getApiClient().checkIn(questId, input),
    // Tick the node straight away; the refetch below confirms it.
    onSuccess: (result, { questId, input }) =>
      client.setQueryData<QuestDetail>(queryKeys.quests.detail(questId), (quest) =>
        quest && {
          ...quest,
          myCheckIns: [
            ...quest.myCheckIns.filter((c) => c.stopId !== input.stopId),
            { stopId: input.stopId, verified: result.verified },
          ],
          myCompletedAt: result.questCompleted ? new Date().toISOString() : quest.myCompletedAt,
        },
      ),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.quests.all }),
        client.invalidateQueries({ queryKey: queryKeys.me }),
        client.invalidateQueries({ queryKey: queryKeys.admin.checkIns }),
      ]),
  });
}
