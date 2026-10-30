import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { createMockAdapter } from "@/lib/api/mock/adapter";
import { setRole } from "@/lib/api/mock/__tests__/helpers";
import { resetMockDb } from "@/lib/api/mock/db";
import { PlayerHeader } from "../PlayerHeader";

// Production-shaped build: admin console is only via /admin/sign-in.
vi.mock("@/lib/devtools", () => ({ devToolsEnabled: false }));

const holder = vi.hoisted(() => ({ api: undefined as unknown as ApiClient }));
vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/discover",
}));

beforeEach(() => {
  resetMockDb();
  setRole("admin");
  holder.api = createMockAdapter({ latency: () => 0 });
});

afterEach(cleanup);

describe("PlayerHeader with dev tools off", () => {
  it("never exposes an Admin shortcut in the player chrome", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <PlayerHeader />
      </QueryClientProvider>,
    );
    await screen.findByText("Explorer, level 3");
    expect(screen.queryByRole("link", { name: /Admin/ })).toBeNull();
  });
});
