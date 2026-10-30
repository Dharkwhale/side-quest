import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { signInForTests, signOutForTests } from "@/lib/auth/testSession";
import { AdminAuthGate } from "../AdminAuthGate";

const holder = vi.hoisted(() => ({
  api: undefined as unknown as ApiClient,
  replace: vi.fn() as (href: string) => void,
}));

vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: holder.replace, push: vi.fn() }),
}));
vi.mock("@/lib/devtools", () => ({ devToolsEnabled: false }));

function renderGate(ui: ReactNode = <p>Console</p>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AdminAuthGate>{ui}</AdminAuthGate>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  holder.replace = vi.fn();
  signOutForTests();
  await import("@/lib/auth/session").then((m) => m.useAuthSession.persist.rehydrate());
  holder.api = {
    getMe: vi.fn().mockResolvedValue({
      user: { id: "u1", role: "admin", handle: "admin", name: "Admin" },
      createdQuests: [],
      joinedQuests: [],
      suggestions: [],
    }),
  } as unknown as ApiClient;
});

afterEach(() => {
  cleanup();
  signOutForTests();
  vi.clearAllMocks();
});

describe("AdminAuthGate", () => {
  it("redirects unsigned visitors to admin sign-in", async () => {
    renderGate();
    await waitFor(() => expect(holder.replace).toHaveBeenCalledWith("/admin/sign-in"));
  });

  it("renders children when the live role is admin", async () => {
    signInForTests();
    renderGate();
    expect(await screen.findByText("Console")).toBeTruthy();
    expect(holder.replace).not.toHaveBeenCalled();
  });

  it("redirects signed-in players", async () => {
    signInForTests();
    (holder.api.getMe as ReturnType<typeof vi.fn>).mockResolvedValue({
      user: { id: "u1", role: "player", handle: "dev", name: "Dev" },
      createdQuests: [],
      joinedQuests: [],
      suggestions: [],
    });
    renderGate();
    await waitFor(() =>
      expect(holder.replace).toHaveBeenCalledWith("/admin/sign-in?error=not_admin"),
    );
  });
});
