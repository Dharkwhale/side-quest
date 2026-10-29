import { describe, expect, it } from "vitest";
import { mapApiSuggestion } from "./mapSuggestion";

describe("mapApiSuggestion", () => {
  it("maps snake_case fields and slugifies the area name", () => {
    expect(
      mapApiSuggestion(
        {
          id: "sug-1",
          name: "Lekki Conservation Centre",
          area: "Tarkwa Bay",
          category: "photography",
          reason: "Canopy walkway.",
          has_visited: true,
          status: "pending",
          reject_reason: null,
          stop_id: null,
          qp_awarded: 0,
          reviewed_at: null,
        },
        "u-me",
      ),
    ).toEqual({
      id: "sug-1",
      userId: "u-me",
      name: "Lekki Conservation Centre",
      areaId: "tarkwa-bay",
      category: "photo",
      reason: "Canopy walkway.",
      hasVisited: true,
      status: "pending",
      rejectReason: null,
      stopId: null,
      reviewedBy: null,
      reviewedAt: null,
    });
  });
});
