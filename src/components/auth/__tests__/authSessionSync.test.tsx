import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthSession } from "@/lib/auth/session";
import { AuthSessionSync } from "../AuthSessionSync";

const sync = vi.hoisted(() => vi.fn(async () => true));

vi.mock("@/lib/auth/api", () => ({
  syncSessionFromApi: () => sync(),
}));

beforeEach(() => {
  sync.mockClear();
  localStorage.clear();
  useAuthSession.setState({ token: "", userId: "", cookieSession: false });
  vi.restoreAllMocks();
});

afterEach(cleanup);

describe("AuthSessionSync", () => {
  it("does not sync before persist has hydrated", () => {
    vi.spyOn(useAuthSession.persist, "hasHydrated").mockReturnValue(false);
    render(<AuthSessionSync />);
    expect(sync).not.toHaveBeenCalled();
  });

  it("syncs once after persist has hydrated", async () => {
    vi.spyOn(useAuthSession.persist, "hasHydrated").mockReturnValue(true);
    render(<AuthSessionSync />);
    await waitFor(() => expect(sync).toHaveBeenCalledTimes(1));
  });
});
