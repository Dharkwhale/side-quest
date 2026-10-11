import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter } from "@/lib/api/mock/adapter";
import { resetMockDb } from "@/lib/api/mock/db";
import { questInput } from "@/lib/api/mock/__tests__/helpers";
import type { MeResponse, QuestListItem } from "@/lib/api/types";
import { queryKeys } from "../keys";
import { useCreateQuest, useDeleteQuest } from "../quests";

const holder = vi.hoisted(() => ({ api: undefined as unknown as ApiClient }));

vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));

// Nothing observes these queries, so invalidation doesn't refetch them:
// what's cached afterwards is exactly what the hooks wrote.
async function setup() {
  resetMockDb();
  holder.api = createMockAdapter({ latency: () => 0 });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: Infinity } },
  });
  client.setQueryData(queryKeys.me, await holder.api.getMe());
  client.setQueryData(queryKeys.quests.list({}), await holder.api.getQuests());
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

const me = (client: QueryClient) => client.getQueryData<MeResponse>(queryKeys.me)!;
const feed = (client: QueryClient) =>
  client.getQueryData<QuestListItem[]>(queryKeys.quests.list({}))!.map((q) => q.id);

beforeEach(() => {
  document.cookie = "sq-mock-role=player; path=/";
});

describe("useCreateQuest", () => {
  it("puts the new quest first under Created by you at once", async () => {
    const { client, wrapper } = await setup();
    const { result } = renderHook(() => useCreateQuest(), { wrapper });
    const quest = await act(() => result.current.mutateAsync(questInput({ title: "Fresh" })));
    expect(me(client).createdQuests.map((q) => q.id)).toEqual([quest.id, "q-mine", "q-squad", "q-jollof"]);
  });
});

describe("useDeleteQuest", () => {
  it("drops the quest from every cached list at once", async () => {
    const { client, wrapper } = await setup();
    expect(feed(client)).toContain("q-mine");
    const { result } = renderHook(() => useDeleteQuest(), { wrapper });
    await act(() => result.current.mutateAsync("q-mine"));
    expect(me(client).createdQuests.map((q) => q.id)).toEqual(["q-squad", "q-jollof"]);
    expect(feed(client)).not.toContain("q-mine");
  });
});
