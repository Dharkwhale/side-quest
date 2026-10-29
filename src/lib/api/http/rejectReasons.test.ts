import { describe, expect, it } from "vitest";
import { fromApiRejectReason, toApiRejectReason } from "./rejectReasons";

describe("rejectReasons", () => {
  it("maps labels to wire codes and back", () => {
    expect(toApiRejectReason("Not a public place")).toBe("not_public");
    expect(toApiRejectReason("Already a stop")).toBe("already_a_stop");
    expect(fromApiRejectReason("not_public")).toBe("Not a public place");
    expect(fromApiRejectReason("Already a stop")).toBe("Already a stop");
    expect(fromApiRejectReason(null)).toBeNull();
  });
});
