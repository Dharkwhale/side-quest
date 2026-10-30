import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/types";
import { AuthCallbackScreen } from "../AuthCallbackScreen";

const replace = vi.fn();
const verifyMagicLink = vi.fn<(token: string) => Promise<{ token: string; userId: string }>>();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
}));

vi.mock("@/lib/auth/api", () => ({
  verifyMagicLink: (token: string) => verifyMagicLink(token),
}));

describe("AuthCallbackScreen", () => {
  beforeEach(() => {
    replace.mockReset();
    verifyMagicLink.mockReset();
    verifyMagicLink.mockResolvedValue({ token: "jwt", userId: "u-1" });
    sessionStorage.clear();
  });

  afterEach(() => cleanup());

  it("exchanges the token on load and redirects", async () => {
    render(<AuthCallbackScreen token="once" redirect="/quests" />);
    expect(screen.getByText(/Finishing Google sign-in/)).toBeTruthy();
    await waitFor(() => expect(verifyMagicLink).toHaveBeenCalledWith("once"));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/quests"));
  });

  it("sends expired or failed exchanges to sign-in with google error", async () => {
    verifyMagicLink.mockRejectedValue(new ApiError("VALIDATION", "used"));
    render(<AuthCallbackScreen token="bad" redirect="/mine" />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/sign-in?error=google"));
  });

  it("sends failed admin Google exchanges back to admin sign-in", async () => {
    verifyMagicLink.mockRejectedValue(new ApiError("VALIDATION", "used"));
    render(<AuthCallbackScreen token="bad-admin" redirect="/admin" />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin/sign-in?error=google"));
  });

  it("sends missing token straight to sign-in", async () => {
    render(<AuthCallbackScreen redirect="/discover" />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/sign-in?error=google"));
    expect(verifyMagicLink).not.toHaveBeenCalled();
  });
});
