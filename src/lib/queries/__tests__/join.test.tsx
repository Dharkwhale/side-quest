import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter } from "@/lib/api/mock/adapter";
import { resetMockDb } from "@/lib/api/mock/db";
import { ApiError, type QuestDetail, type QuestListItem } from "@/lib/api/types";
import { queryKeys } from "../keys";
import { useJoinQuest, useLeaveQuest } from "../quests";

const holder = vi.hoisted(() => ({ api: undefined as unknown as ApiClient }));

vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));

/** A join or leave that waits until the test settles it. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function setup() {
  resetMockDb();
  const real = createMockAdapter({ latency: () => 0 });
  holder.api = real;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: Infinity } },
  });
  client.setQueryData(queryKeys.quests.detail("q-food"), await real.getQuest("q-food"));
  client.setQueryData(queryKeys.quests.list({}), await real.getQuests());
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { real, client, wrapper };
}

const detail = (client: QueryClient) =>
  client.getQueryData<QuestDetail>(queryKeys.quests.detail("q-food"))!;
const listed = (client: QueryClient) =>
  client
    .getQueryData<QuestListItem[]>(queryKeys.quests.list({}))!
    .find((q) => q.id === "q-food")!;

describe("useJoinQuest", () => {
  beforeEach(() => {
    document.cookie = "sq-mock-role=player; path=/";
  });

  it("updates every cached copy at once, then rolls back on error", async () => {
    const { real, client, wrapper } = await setup();
    const pending = deferred<QuestDetail>();
    holder.api = { ...real, joinQuest: () => pending.promise };

    const { result } = renderHook(() => useJoinQuest(), { wrapper });
    act(() => result.current.mutate({ id: "q-food" }));

    await waitFor(() => expect(detail(client).myStatus).toBe("joined"));
    expect(detail(client).playerCount).toBe(4);
    expect(listed(client)).toMatchObject({ myStatus: "joined", playerCount: 4 });

    await act(async () => {
      pending.reject(new ApiError("QUEST_FULL", "Full"));
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(detail(client)).toMatchObject({ myStatus: "none", playerCount: 3 });
    expect(listed(client)).toMatchObject({ myStatus: "none", playerCount: 3 });
  });

  it("keeps the server's answer on success", async () => {
    const { client, wrapper } = await setup();
    const { result } = renderHook(() => useJoinQuest(), { wrapper });
    await act(() => result.current.mutateAsync({ id: "q-food" }));
    await waitFor(() => expect(detail(client).whatsappUrl).not.toBeNull());
    expect(detail(client)).toMatchObject({ myStatus: "joined", playerCount: 4 });
  });
});

describe("useLeaveQuest", () => {
  it("rolls back a failed leave", async () => {
    const { real, client, wrapper } = await setup();
    await real.joinQuest("q-food");
    client.setQueryData(queryKeys.quests.detail("q-food"), await real.getQuest("q-food"));

    const pending = deferred<QuestDetail>();
    holder.api = { ...real, leaveQuest: () => pending.promise };
    const { result } = renderHook(() => useLeaveQuest(), { wrapper });
    act(() => result.current.mutate("q-food"));

    await waitFor(() => expect(detail(client).myStatus).toBe("none"));
    expect(detail(client).whatsappUrl).toBeNull();

    await act(async () => {
      pending.reject(new ApiError("CONFLICT", "Nope"));
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(detail(client)).toMatchObject({ myStatus: "joined", playerCount: 4 });
    expect(detail(client).whatsappUrl).not.toBeNull();
  });
});
