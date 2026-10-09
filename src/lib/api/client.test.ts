import { describe, expect, it, vi } from "vitest";
import { resolveApiClient } from "./client";

describe("resolveApiClient", () => {
  it("returns the mock adapter for mock", () => {
    expect(resolveApiClient("mock").getQuests).toBeTypeOf("function");
  });

  it("falls back to the mock adapter and warns once when unset", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    resolveApiClient(undefined);
    resolveApiClient(undefined);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("refuses http until the adapter exists", () => {
    expect(() => resolveApiClient("http")).toThrow("http adapter not built yet");
  });

  it("refuses unknown modes", () => {
    expect(() => resolveApiClient("graphql")).toThrow("Unknown NEXT_PUBLIC_API_MODE");
  });
});
