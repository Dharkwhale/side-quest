import { describe, expect, it } from "vitest";
import { resolveDevToolsEnabled } from "./devtools";

describe("resolveDevToolsEnabled", () => {
  it("is on when the flag is true outside production", () => {
    expect(resolveDevToolsEnabled("true", "preview")).toBe(true);
    expect(resolveDevToolsEnabled("true", undefined)).toBe(true);
  });

  it("is forced off on Vercel production even when the flag is true", () => {
    expect(resolveDevToolsEnabled("true", "production")).toBe(false);
  });

  it("is off when the flag is missing or not exactly true", () => {
    expect(resolveDevToolsEnabled(undefined, "preview")).toBe(false);
    expect(resolveDevToolsEnabled("false", "development")).toBe(false);
    expect(resolveDevToolsEnabled("TRUE", "development")).toBe(false);
  });
});
