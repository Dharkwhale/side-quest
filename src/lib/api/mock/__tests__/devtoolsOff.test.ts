import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "../../client";
import { currentRole } from "../adapter";
import { expectCode, setRole, setup } from "./helpers";

// A production build: dev tools off, whatever the env says.
vi.mock("@/lib/devtools", () => ({ devToolsEnabled: false }));

let api: ApiClient;

beforeEach(() => {
  api = setup();
  setRole("admin");
});

describe("with dev tools off", () => {
  it("ignores an admin role cookie", async () => {
    expect(currentRole()).toBe("player");
    expect((await api.getMe()).user.role).toBe("player");
  });

  it("keeps admin methods forbidden", async () => {
    await expectCode(api.getSuggestions(), "FORBIDDEN");
    await expectCode(api.getUnverifiedCheckIns(), "FORBIDDEN");
  });
});
