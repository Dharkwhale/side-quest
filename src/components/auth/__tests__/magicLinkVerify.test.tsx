import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/types";
import { MagicLinkVerifyScreen } from "../MagicLinkVerifyScreen";

const replace = vi.fn();
const verifyMagicLink = vi.fn<(token: string) => Promise<{ token: string; userId: string }>>();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
}));

vi.mock("@/lib/auth/api", () => ({
  verifyMagicLink: (token: string) => verifyMagicLink(token),
}));

describe("MagicLinkVerifyScreen", () => {
  beforeEach(() => {
    replace.mockReset();
    verifyMagicLink.mockReset();
    verifyMagicLink.mockResolvedValue({ token: "jwt", userId: "u-1" });
  });

  afterEach(() => cleanup());

  it("does not call the API on load — only after Sign in", async () => {
    render(<MagicLinkVerifyScreen token="abc" redirect="/quests" />);
    expect(verifyMagicLink).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(verifyMagicLink).toHaveBeenCalledWith("abc"));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/quests"));
  });

  it("shows expired state with send-new link on 400", async () => {
    verifyMagicLink.mockRejectedValue(new ApiError("VALIDATION", "used up"));
    render(<MagicLinkVerifyScreen token="old" redirect="/mine" />);
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() =>
      expect(screen.getByText("This link has expired or was already used")).toBeTruthy(),
    );
    expect(screen.getByRole("link", { name: "Send a new magic link" }).getAttribute("href")).toBe(
      "/sign-in/magic?next=%2Fmine",
    );
    expect(replace).not.toHaveBeenCalled();
  });

  it("shows expired immediately when the token is missing", () => {
    render(<MagicLinkVerifyScreen redirect="/discover" />);
    expect(screen.getByText("This link has expired or was already used")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();
  });
});
