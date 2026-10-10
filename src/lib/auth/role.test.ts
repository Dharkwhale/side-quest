import { describe, expect, it } from "vitest";
import { resolveRole } from "./role";

describe("resolveRole", () => {
  it("reads the cookie while dev tools are on", () => {
    expect(resolveRole("admin", true)).toBe("admin");
    expect(resolveRole("player", true)).toBe("player");
    expect(resolveRole(undefined, true)).toBe("player");
    expect(resolveRole("superuser", true)).toBe("player");
  });

  it("ignores the cookie while dev tools are off", () => {
    expect(resolveRole("admin", false)).toBe("player");
    expect(resolveRole(undefined, false)).toBe("player");
  });

  it("defaults to the build's devToolsEnabled", () => {
    // vitest.config sets NEXT_PUBLIC_DEV_TOOLS=true.
    expect(resolveRole("admin")).toBe("admin");
  });
});
