import { describe, expect, it } from "vitest";
import { safeReturnTo, signInHref } from "./returnTo";

describe("safeReturnTo", () => {
  it("allows same-app relative paths", () => {
    expect(safeReturnTo("/quests/q-1")).toBe("/quests/q-1");
    expect(safeReturnTo("/create")).toBe("/create");
  });

  it("rejects open redirects", () => {
    expect(safeReturnTo("https://evil.example")).toBe("/discover");
    expect(safeReturnTo("//evil.example")).toBe("/discover");
    expect(safeReturnTo("")).toBe("/discover");
    expect(safeReturnTo(null)).toBe("/discover");
  });
});

describe("signInHref", () => {
  it("omits next when returning to Discover", () => {
    expect(signInHref("/discover")).toBe("/sign-in");
    expect(signInHref()).toBe("/sign-in");
  });

  it("encodes a safe next path", () => {
    expect(signInHref("/quests/q-1")).toBe("/sign-in?next=%2Fquests%2Fq-1");
  });
});
