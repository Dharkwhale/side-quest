import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MOCK_ROLE_COOKIE } from "@/lib/api/mock/adapter";
import { DevMenu } from "../DevMenu";

const reset = vi.hoisted(() => vi.fn());
const clear = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/mock/db", () => ({ resetMockDb: reset, clearMockQuests: clear }));

beforeEach(() => {
  // jsdom can't reload; it reports "not implemented" on the console.
  vi.spyOn(console, "error").mockImplementation(() => {});
  document.cookie = `${MOCK_ROLE_COOKIE}=; max-age=0; path=/`;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  reset.mockClear();
  clear.mockClear();
});

const toggle = () => screen.getByRole("button", { name: "🛠 Dev" });

describe("DevMenu", () => {
  it("opens and closes with Escape, returning focus", () => {
    render(<DevMenu />);
    fireEvent.click(toggle());
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("button", { name: "🧑🏾 Player" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(toggle());
  });

  it("sets the role cookie", () => {
    render(<DevMenu />);
    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole("button", { name: "🛠️ Admin" }));
    expect(document.cookie).toContain(`${MOCK_ROLE_COOKIE}=admin`);
  });

  it("resets the mock data", () => {
    render(<DevMenu />);
    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole("button", { name: "♻️ Reset mock data" }));
    expect(reset).toHaveBeenCalledOnce();
  });

  it("clears all quests", () => {
    render(<DevMenu />);
    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole("button", { name: "🧹 Clear all quests" }));
    expect(clear).toHaveBeenCalledOnce();
    expect(reset).not.toHaveBeenCalled();
  });
});
