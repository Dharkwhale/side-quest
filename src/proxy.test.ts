// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, proxy } from "./proxy";

function request(path = "/admin/stops") {
  return new NextRequest(`http://localhost:3000${path}`);
}

describe("proxy", () => {
  it("matches /admin paths", () => {
    expect(config.matcher).toEqual(["/admin/:path*"]);
  });

  it("passes every /admin request through (role checked in AdminAuthGate)", () => {
    const res = proxy(request("/admin/stops"));
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-next")).toBe("1");

    const signIn = proxy(request("/admin/sign-in"));
    expect(signIn.headers.get("location")).toBeNull();
    expect(signIn.headers.get("x-middleware-next")).toBe("1");
  });
});
