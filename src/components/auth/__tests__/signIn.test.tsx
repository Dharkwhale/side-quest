import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SignInScreen } from "../SignInScreen";

const replace = vi.fn();
const login = vi.fn<(email: string, password: string) => Promise<{ token: string; userId: string }>>();
const googleStartUrlOrNull = vi.fn<(redirect: string) => string | null>(
  () => "https://api.example.com/google",
);

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
}));

vi.mock("@/lib/auth/api", () => ({
  login: (email: string, password: string) => login(email, password),
  googleStartUrlOrNull: (redirect: string) => googleStartUrlOrNull(redirect),
}));

describe("SignInScreen", () => {
  beforeEach(() => {
    replace.mockReset();
    login.mockReset();
    login.mockResolvedValue({ token: "jwt", userId: "u-1" });
    googleStartUrlOrNull.mockReset();
    googleStartUrlOrNull.mockReturnValue("https://api.example.com/google");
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
    expect(google.getAttribute("target")).toBe("_self");
    expect(googleStartUrlOrNull).toHaveBeenCalledWith("/discover");
    expect(screen.getByRole("link", { name: /Sign in with magic link/ })).toBeTruthy();
  });

  it("still shows Google as a button when the API URL is unavailable", () => {
    googleStartUrlOrNull.mockReturnValue(null);
    render(<SignInScreen />);
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Continue with Google" })).toBeNull();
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
