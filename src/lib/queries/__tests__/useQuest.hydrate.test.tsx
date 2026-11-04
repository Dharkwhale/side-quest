import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter } from "@/lib/api/mock/adapter";
import { resetMockDb } from "@/lib/api/mock/db";
import { useAuthSession } from "@/lib/auth/session";
import { useQuest } from "../quests";

const holder = vi.hoisted(() => ({ api: undefined as unknown as ApiClient }));

vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));

function wrapperFor(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  resetMockDb();
  holder.api = createMockAdapter({ latency: () => 0 });
  useAuthSession.setState({ token: "", userId: "", cookieSession: false });
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useQuest auth hydrate", () => {
  it("does not fetch until persist has hydrated", async () => {
    const getQuest = vi.spyOn(holder.api, "getQuest");
    vi.spyOn(useAuthSession.persist, "hasHydrated").mockReturnValue(false);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { result } = renderHook(() => useQuest("q-food"), {
      wrapper: wrapperFor(client),
    });

    expect(result.current.fetchStatus).toBe("idle");
    expect(getQuest).not.toHaveBeenCalled();
  });

  it("fetches after hydrate and refetches when the session identity changes", async () => {
    const getQuest = vi.spyOn(holder.api, "getQuest");
    vi.spyOn(useAuthSession.persist, "hasHydrated").mockReturnValue(true);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    renderHook(() => useQuest("q-food"), { wrapper: wrapperFor(client) });

    await waitFor(() => expect(getQuest).toHaveBeenCalled());
    const afterHydrate = getQuest.mock.calls.length;

    await act(async () => {
      useAuthSession.setState({
        token: "jwt-1",
        userId: "u-1",
        cookieSession: true,
      });
    });

    await waitFor(() =>
      expect(getQuest.mock.calls.length).toBeGreaterThan(afterHydrate),
    );
  });
});
