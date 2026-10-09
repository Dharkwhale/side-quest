import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sheet } from "../Sheet";
import { ToastProvider, useToast } from "../Toast";

const cannon = vi.hoisted(() => vi.fn());
vi.mock("canvas-confetti", () => ({ default: cannon }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  cannon.mockClear();
});

function SheetHarness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <Sheet open={open} onClose={() => setOpen(false)} labelledBy="sheet-title">
        <h3 id="sheet-title">Tejuosho Market</h3>
        <button>First</button>
        <button onClick={() => setOpen(false)}>Last</button>
      </Sheet>
    </>
  );
}

function openSheet() {
  render(<SheetHarness />);
  const trigger = screen.getByRole("button", { name: "Open" });
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
}

describe("Sheet", () => {
  it("opens as a named modal dialog with focus on its first control", () => {
    openSheet();
    const dialog = screen.getByRole("dialog", { name: "Tejuosho Market" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "First" }));
  });

  it("traps Tab and Shift-Tab inside", () => {
    openSheet();
    const first = screen.getByRole("button", { name: "First" });
    const last = screen.getByRole("button", { name: "Last" });
    last.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it("closes on Esc and returns focus to the trigger", () => {
    const trigger = openSheet();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("closes on a scrim tap but not a tap inside", () => {
    openSheet();
    const dialog = screen.getByRole("dialog");
    fireEvent.click(dialog);
    expect(screen.queryByRole("dialog")).not.toBeNull();
    fireEvent.click(dialog.parentElement!);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("Toast", () => {
  function Trigger() {
    const toast = useToast();
    return <button onClick={() => toast("Joined! See you Sat 10 Oct")}>Go</button>;
  }

  it("shows the message, then hides after 2.6 s", () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("Joined! See you Sat 10 Oct");
    expect(status.className).toContain("translate-y-0");
    act(() => vi.advanceTimersByTime(2600));
    expect(status.className).toContain("-translate-y-[150%]");
    vi.useRealTimers();
  });
});

describe("confetti", () => {
  function stubMotion(reduce: boolean) {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduce && query.includes("reduce") }));
  }

  it("fires under normal motion", async () => {
    stubMotion(false);
    const { confetti } = await import("../confetti");
    confetti();
    expect(cannon).toHaveBeenCalled();
  });

  it("does nothing under prefers-reduced-motion", async () => {
    stubMotion(true);
    const { confetti } = await import("../confetti");
    confetti();
    expect(cannon).not.toHaveBeenCalled();
  });
});
