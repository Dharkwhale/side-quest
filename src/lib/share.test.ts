import { afterEach, describe, expect, it, vi } from "vitest";
import { shareLink } from "./share";

const LINK = { title: "The Lagos food run", url: "https://example.test/quests/q-food" };

function stub(name: "share" | "clipboard", value: unknown) {
  Object.defineProperty(navigator, name, { value, configurable: true });
}

afterEach(() => {
  stub("share", undefined);
  stub("clipboard", undefined);
});

describe("shareLink", () => {
  it("uses the share sheet when there is one", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    stub("share", share);
    stub("clipboard", { writeText });
    const toast = vi.fn();

    await shareLink(LINK, toast);

    expect(share).toHaveBeenCalledWith(LINK);
    expect(writeText).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
  });

  it("does nothing when the player cancels the share", async () => {
    stub("share", vi.fn().mockRejectedValue(new DOMException("cancelled", "AbortError")));
    const writeText = vi.fn();
    stub("clipboard", { writeText });
    const toast = vi.fn();

    await shareLink(LINK, toast);

    expect(writeText).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
  });

  it("copies the link without a share sheet", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stub("clipboard", { writeText });
    const toast = vi.fn();

    await shareLink(LINK, toast);

    expect(writeText).toHaveBeenCalledWith(LINK.url);
    expect(toast).toHaveBeenCalledWith("Link copied");
  });

  it("copies the link when sharing fails", async () => {
    stub("share", vi.fn().mockRejectedValue(new DOMException("blocked", "NotAllowedError")));
    const writeText = vi.fn().mockResolvedValue(undefined);
    stub("clipboard", { writeText });
    const toast = vi.fn();

    await shareLink(LINK, toast);

    expect(toast).toHaveBeenCalledWith("Link copied");
  });

  it("says so when the link can't be copied either", async () => {
    const toast = vi.fn();
    await shareLink(LINK, toast);
    expect(toast).toHaveBeenCalledWith("Couldn’t copy the link");
  });
});
