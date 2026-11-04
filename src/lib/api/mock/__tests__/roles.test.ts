import { beforeEach, describe, expect, it } from "vitest";
import type { ApiClient } from "../../client";
import { currentRole } from "../adapter";
import { expectCode, setRole, setup } from "./helpers";

let api: ApiClient;

const stopInput = {
  name: "Jazzhole",
  areaId: "ikoyi",
  category: "art" as const,
  icon: "🎶",
  tip: "Records and coffee.",
  lat: 6.45,
  lng: 3.43,
  status: "live" as const,
  isPartner: false,
  partnerPerk: null,
  checkInRadiusM: null,
  maxAccuracyM: null,
};

beforeEach(() => {
  api = setup();
});

describe("mock role cookie", () => {
  it("defaults to player", () => {
    document.cookie = "sq-mock-role=; path=/; max-age=0";
    expect(currentRole()).toBe("player");
  });

  it("reads admin from the cookie", async () => {
    setRole("admin");
    expect(currentRole()).toBe("admin");
    expect((await api.getMe()).user.role).toBe("admin");
  });

  it("treats any other value as player", () => {
    document.cookie = "sq-mock-role=superuser; path=/";
    expect(currentRole()).toBe("player");
  });
});

describe("admin methods", () => {
  it("throw FORBIDDEN for players", async () => {
    const calls: Array<() => Promise<unknown>> = [
      () => api.getSuggestions(),
      () => api.approveSuggestion("s-jazzhole", { lat: 6.45, lng: 3.43, icon: "🎶" }),
      () => api.rejectSuggestion("s-jazzhole", "Not enough info"),
      () => api.getAdminStops(),
      () => api.upsertStop(stopInput),
      () => api.getAdminAreas(),
      () => api.upsertArea({ name: "Jibowu", regionApiId: 1, sortOrder: 3 }),
      () => api.deleteArea(999),
      () => api.getAdminRegions(),
      () =>
        api.upsertRegion({
          name: "Ibadan South",
          icon: "🌴",
          city: "Ibadan",
          sortOrder: 7,
        }),
      () => api.deleteRegion(999),
      () => api.getAdminQuests(),
      () => api.setQuestHidden("q-food", true),
      () => api.getUnverifiedCheckIns(),
      () => api.approveCheckIn("c-1"),
    ];
    for (const call of calls) await expectCode(call(), "FORBIDDEN");
  });

  it("hide quests from players but not from admins", async () => {
    setRole("admin");
    await api.setQuestHidden("q-food", true);
    expect((await api.getAdminQuests()).find((q) => q.id === "q-food")?.hidden).toBe(true);

    setRole("player");
    await expectCode(api.getQuest("q-food"), "NOT_FOUND");
    expect((await api.getQuests()).map((q) => q.id)).not.toContain("q-food");
  });
});

describe("upsertStop", () => {
  beforeEach(() => setRole("admin"));

  it("creates a stop without a discovery credit, even if the body sets one", async () => {
    const stop = await api.upsertStop({ ...stopInput, discoveredBy: "u-wale" } as never);
    expect(stop.discoveredBy).toBeNull();
    expect((await api.getStops()).some((s) => s.id === stop.id)).toBe(true);
  });

  it("enforces a unique name per area, ignoring case", async () => {
    await expectCode(
      api.upsertStop({ ...stopInput, name: "freedom park", areaId: "lagos-island" }),
      "DUPLICATE",
    );
    await expect(
      api.upsertStop({ ...stopInput, name: "Freedom Park", areaId: "ikoyi" }),
    ).resolves.toBeTruthy();
  });

  it("archives a stop: gone from players' lists, kept in existing quests", async () => {
    const [stop] = (await api.getAdminStops()).filter((s) => s.id === "stop-freedom-park");
    await api.upsertStop({ ...stop, status: "archived" });

    expect((await api.getAdminStops()).some((s) => s.id === stop.id)).toBe(true);
    setRole("player");
    expect((await api.getStops()).some((s) => s.id === stop.id)).toBe(false);
    const art = await api.getQuest("q-art");
    expect(art.stops.map((s) => s.stop.id)).toContain("stop-freedom-park");
  });

  it("marks partners with a perk", async () => {
    const [stop] = (await api.getAdminStops()).filter((s) => s.id === "stop-terra-kulture");
    const updated = await api.upsertStop({ ...stop, isPartner: true, partnerPerk: "10% off" });
    expect(updated).toMatchObject({ isPartner: true, partnerPerk: "10% off" });
  });
});
