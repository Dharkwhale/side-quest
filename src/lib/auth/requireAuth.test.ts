import { describe, expect, it, vi } from "vitest";
import { requireAuth } from "./requireAuth";
import { useAuthSession } from "./session";

describe("requireAuth", () => {
  it("returns true when signed in", () => {
    useAuthSession.setState({ token: "jwt", userId: "u-1", cookieSession: true });
    const push = vi.fn();
    expect(requireAuth({ push }, "/quests/q-1")).toBe(true);
    expect(push).not.toHaveBeenCalled();
  });

  it("redirects guests to sign-in with next", () => {
    useAuthSession.setState({ token: "", userId: "", cookieSession: false });
    const push = vi.fn();
    expect(requireAuth({ push }, "/quests/q-1")).toBe(false);
    expect(push).toHaveBeenCalledWith("/sign-in?next=%2Fquests%2Fq-1");
  });
});
