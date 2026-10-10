// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

async function loadProxy(devToolsEnabled: boolean) {
  vi.resetModules();
  vi.doMock("@/lib/devtools", () => ({ devToolsEnabled }));
  return (await import("./proxy")).proxy;
}

function request(role?: string) {
  return new NextRequest("http://localhost:3000/admin/stops", {
    headers: role ? { cookie: `sq-mock-role=${role}` } : {},
  });
}

afterEach(() => {
  vi.doUnmock("@/lib/devtools");
});

describe("proxy", () => {
  it("only guards /admin", async () => {
    expect((await import("./proxy")).config.matcher).toEqual(["/admin/:path*"]);
  });

  describe("with dev tools on", () => {
    it("lets an admin through", async () => {
      const proxy = await loadProxy(true);
      const res = proxy(request("admin"));
      expect(res.headers.get("location")).toBeNull();
      expect(res.headers.get("x-middleware-next")).toBe("1");
    });

    it.each([["player"], [undefined]])("sends role %s to Discover", async (role) => {
      const proxy = await loadProxy(true);
      const res = proxy(request(role));
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe("http://localhost:3000/discover");
    });
  });

  describe("with dev tools off", () => {
    it("sends even an admin cookie to Discover", async () => {
      const proxy = await loadProxy(false);
      const res = proxy(request("admin"));
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe("http://localhost:3000/discover");
    });
  });
});
