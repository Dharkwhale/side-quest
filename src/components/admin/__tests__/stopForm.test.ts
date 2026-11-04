import { describe, expect, it } from "vitest";
import type { AdminSuggestionView, Stop } from "@/lib/api/types";
import {
  emptyStop,
  fromStop,
  fromSuggestion,
  parseMapsLink,
  stopFormSchema,
  stopPatch,
  toApproveInput,
  toUpsertInput,
} from "../stopForm";

describe("parseMapsLink", () => {
  it.each([
    ["https://www.google.com/maps/place/Nike+Art/@6.4371,3.4836,17z/data=!3m1", 6.4371, 3.4836],
    ["https://www.google.com/maps/@-6.5,-3.25,15z", -6.5, -3.25],
    ["https://maps.google.com/?q=6.4281,3.4219", 6.4281, 3.4219],
    ["https://maps.google.com/maps?hl=en&q=6.4281,%203.4219", 6.4281, 3.4219],
    ["https://www.google.com/maps/search/?api=1&query=6.4281%2C3.4219", 6.4281, 3.4219],
    ["  https://maps.google.com/?q=6.45,3.39  ", 6.45, 3.39],
  ])("reads %s", (link, lat, lng) => {
    expect(parseMapsLink(link)).toEqual({ lat, lng });
  });

  it("prefers q= over a map-centre @ in the same link", () => {
    expect(parseMapsLink("https://maps.google.com/@1,2,15z?q=6.4,3.4")).toEqual({ lat: 6.4, lng: 3.4 });
  });

  it.each([
    ["https://maps.app.goo.gl/AbCdEf"],
    ["https://maps.google.com/?q=Nike+Art+Gallery"],
    ["https://maps.google.com/?q=96.5,3.4"],
    ["https://maps.google.com/@6.5,193.4,15z"],
    ["not a link"],
    ["%E0%A4%A"],
    [""],
  ])("returns null for %s", (link) => {
    expect(parseMapsLink(link)).toBeNull();
  });
});

const suggestion: AdminSuggestionView = {
  id: "s-1",
  userId: "u-tunde",
  name: "Jazzhole",
  areaId: "ikoyi",
  category: "art",
  reason: "Records and coffee.",
  hasVisited: true,
  status: "pending",
  rejectReason: null,
  stopId: null,
  reviewedBy: null,
  reviewedAt: null,
  suggester: { name: "Tunde", handle: "tunde" },
  areaName: "Ikoyi",
  duplicateOf: null,
};

const stop: Stop = {
  id: "stop-1",
  name: "Nike Art Gallery",
  areaId: "lekki",
  category: "art",
  icon: "🎨",
  tip: "Five floors of art.",
  lat: 6.43,
  lng: 3.48,
  status: "archived",
  discoveredBy: null,
  isPartner: true,
  partnerPerk: "10% off prints",
  checkInRadiusM: 400,
  maxAccuracyM: 150,
  createdAt: "2026-10-01T00:00:00.000Z",
};

describe("stopFormSchema", () => {
  it("parses coordinates typed as text", () => {
    const values = stopFormSchema.parse({ ...fromSuggestion(suggestion), lat: " 6.45 ", lng: "3.43" });
    expect(values).toMatchObject({ lat: 6.45, lng: 3.43 });
  });

  it("requires both coordinates, in range", () => {
    const empty = stopFormSchema.safeParse(fromSuggestion(suggestion));
    const messages = empty.error?.issues.map((i) => i.message);
    expect(messages).toEqual(["Add the latitude", "Add the longitude"]);

    const bad = stopFormSchema.safeParse({ ...fromSuggestion(suggestion), lat: "abc", lng: "200" });
    expect(bad.error?.issues.map((i) => i.message)).toEqual([
      "The latitude must be a number",
      "The longitude must be between -180 and 180",
    ]);
  });

  it("needs a perk for a partner stop", () => {
    const result = stopFormSchema.safeParse({ ...fromStop(stop), partnerPerk: "  " });
    expect(result.error?.issues[0]).toMatchObject({ path: ["partnerPerk"], message: "Add the partner perk" });
  });
});

describe("prefill and API bodies", () => {
  it("prefills approve from the suggestion, with the reason as the tip", () => {
    expect(fromSuggestion(suggestion)).toMatchObject({
      name: "Jazzhole",
      areaId: "ikoyi",
      category: "art",
      icon: "🎨",
      tip: "Records and coffee.",
      lat: "",
      lng: "",
    });
  });

  it("builds the approve body", () => {
    const values = stopFormSchema.parse({ ...fromSuggestion(suggestion), lat: "6.45", lng: "3.43", icon: "🎶" });
    expect(toApproveInput(values)).toEqual({
      lat: 6.45,
      lng: 3.43,
      icon: "🎶",
      name: "Jazzhole",
      tip: "Records and coffee.",
    });
  });

  it("keeps id and status on edit, and drops the perk when not a partner", () => {
    const values = stopFormSchema.parse({ ...fromStop(stop), isPartner: false });
    expect(toUpsertInput(values, stop)).toMatchObject({
      id: "stop-1",
      status: "archived",
      isPartner: false,
      partnerPerk: null,
      checkInRadiusM: 400,
      maxAccuracyM: 150,
    });
  });

  it("creates live stops with no id and null GPS gates when blank", () => {
    const values = stopFormSchema.parse({
      ...emptyStop(),
      name: "Jazzhole",
      areaId: "ikoyi",
      tip: "Records.",
      lat: "6.4",
      lng: "3.4",
    });
    const body = toUpsertInput(values);
    expect(body).not.toHaveProperty("id");
    expect(body.status).toBe("live");
    expect(body.checkInRadiusM).toBeNull();
    expect(body.maxAccuracyM).toBeNull();
  });

  it("accepts custom GPS gates and rejects out-of-range metres", () => {
    const ok = stopFormSchema.parse({
      ...fromStop(stop),
      checkInRadiusM: "500",
      maxAccuracyM: "80",
    });
    expect(ok.checkInRadiusM).toBe(500);
    expect(ok.maxAccuracyM).toBe(80);

    const bad = stopFormSchema.safeParse({
      ...fromStop(stop),
      checkInRadiusM: "20",
      maxAccuracyM: "5",
    });
    expect(bad.error?.issues.map((i) => i.path[0])).toEqual(
      expect.arrayContaining(["checkInRadiusM", "maxAccuracyM"]),
    );
  });

  it("patches one field of a stop", () => {
    expect(stopPatch(stop, { status: "live" })).toMatchObject({
      id: "stop-1",
      status: "live",
      isPartner: true,
      checkInRadiusM: 400,
    });
  });
});
