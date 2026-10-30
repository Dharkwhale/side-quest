import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { AdminSignInScreen, NOT_ADMIN_MESSAGE } from "../AdminSignInScreen";

const holder = vi.hoisted(() => ({
  api: undefined as unknown as ApiClient,
  replace: vi.fn() as (href: string) => void,
  login: vi.fn(),
  googleStartUrlOrNull: vi.fn<(redirect: string) => string | null>(
    () => "https://api.example.com/google",
  ),
}));

vi.mock("@/lib/api/client", () => ({ getApiClient: () => holder.api }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: holder.replace, push: vi.fn() }),
}));
vi.mock("@/lib/auth/api", () => ({
  login: (...args: unknown[]) => holder.login(...args),
  googleStartUrlOrNull: (redirect: string) => holder.googleStartUrlOrNull(redirect),
}));

beforeEach(() => {
  holder.replace = vi.fn();
  holder.login = vi.fn().mockResolvedValue({ token: "t", userId: "u1", cookieSession: true });
  holder.googleStartUrlOrNull.mockReset();
  holder.googleStartUrlOrNull.mockReturnValue("https://api.example.com/google");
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
  vi.clearAllMocks();
});

describe("AdminSignInScreen", () => {
  it("signs in and enters admin when the account is an admin", async () => {
    render(<AdminSignInScreen />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password1" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in to admin" }));
    await waitFor(() => expect(holder.replace).toHaveBeenCalledWith("/admin"));
    expect(holder.login).toHaveBeenCalledWith("a@b.co", "password1");
  });

  it("bounces a player account to Discover after login", async () => {
    (holder.api.getMe as ReturnType<typeof vi.fn>).mockResolvedValue({
      user: { id: "u1", role: "player", handle: "dev", name: "Dev" },
      createdQuests: [],
      joinedQuests: [],
      suggestions: [],
    });
    render(<AdminSignInScreen />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "p@b.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password1" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in to admin" }));
    await waitFor(() => expect(holder.replace).toHaveBeenCalledWith("/discover"));
    expect(screen.getByRole("alert").textContent).toContain(NOT_ADMIN_MESSAGE);
  });

  it("shows the not_admin query error", () => {
    render(<AdminSignInScreen error="not_admin" />);
    expect(screen.getByRole("alert").textContent).toContain(NOT_ADMIN_MESSAGE);
  });

  it("links Continue with Google back to /admin", () => {
    render(<AdminSignInScreen />);
    const google = screen.getByRole("link", { name: "Continue with Google" });
    expect(google.getAttribute("href")).toBe("https://api.example.com/google");
    expect(google.getAttribute("target")).toBe("_self");
    expect(holder.googleStartUrlOrNull).toHaveBeenCalledWith("/admin");
  });

  it("falls back to a button when the API URL is unavailable", () => {
    holder.googleStartUrlOrNull.mockReturnValue(null);
    render(<AdminSignInScreen />);
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Continue with Google" })).toBeNull();
  });

  it("shows the google query error", () => {
    render(<AdminSignInScreen error="google" />);
    expect(screen.getByRole("alert").textContent).toMatch(/Google sign-in/);
  });
});
