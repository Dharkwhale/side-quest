import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SignInScreen } from "../SignInScreen";

const replace = vi.fn();
const login = vi.fn<(email: string, password: string) => Promise<{ token: string; userId: string }>>();
const googleStartUrl = vi.fn<(redirect: string) => string>(() => "https://api.example.com/google");

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
}));

vi.mock("@/lib/auth/api", () => ({
  login: (email: string, password: string) => login(email, password),
  googleStartUrl: (redirect: string) => googleStartUrl(redirect),
}));

describe("SignInScreen", () => {
  beforeEach(() => {
    replace.mockReset();
    login.mockReset();
    login.mockResolvedValue({ token: "jwt", userId: "u-1" });
  });

  afterEach(() => cleanup());

  it("shows layout B: form, forgot, sign up, Google and magic link", () => {
    render(<SignInScreen />);
    expect(screen.getByLabelText("Email")).toBeTruthy();
    expect(screen.getByLabelText("Password")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Forgot password?" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sign up" })).toBeTruthy();
    const google = screen.getByRole("link", { name: "Continue with Google" });
    expect(google.getAttribute("href")).toBe("https://api.example.com/google");
    expect(googleStartUrl).toHaveBeenCalledWith("/discover");
    expect(screen.getByRole("link", { name: /Sign in with magic link/ })).toBeTruthy();
  });

  it("signs in and returns to next", async () => {
    render(<SignInScreen next="/quests/q-food" />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password1" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(login).toHaveBeenCalledWith("a@b.co", "password1"));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/quests/q-food"));
  });
});
