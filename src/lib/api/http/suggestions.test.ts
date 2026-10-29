import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSuggestion, toApiCreateSuggestionBody } from "./suggestions";

const fetchMock = vi.fn<typeof fetch>();

const regionsBody = [
  {
    id: 1,
    name: "Mainland",
    icon: "🏙️",
    sort_order: 1,
    city: "Lagos",
    areas: [
      { id: 1, name: "Yaba" },
      { id: 13, name: "Tarkwa Bay" },
    ],
  },
];

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.com");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("toApiCreateSuggestionBody", () => {
  it("serializes to snake_case and maps photo", () => {
    expect(
      toApiCreateSuggestionBody(
        {
          name: "Lekki Conservation Centre",
          areaId: "tarkwa-bay",
          category: "photo",
          reason: "Great photos.",
          hasVisited: true,
        },
        13,
      ),
    ).toEqual({
      name: "Lekki Conservation Centre",
      category: "photography",
      area_id: 13,
      reason: "Great photos.",
      has_visited: true,
    });
  });
});

describe("createSuggestion", () => {
  it("resolves the area slug, POSTs, and maps the response", async () => {
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/api/v1/regions")) {
        return new Response(JSON.stringify(regionsBody), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/api/v1/suggestions") && String(init?.method).toUpperCase() === "POST") {
        return new Response(
          JSON.stringify({
            id: "sug-1",
            name: "Lekki Conservation Centre",
            area: "Tarkwa Bay",
            category: "photography",
            reason: "Great photos.",
            has_visited: true,
            status: "pending",
            reject_reason: null,
            stop_id: null,
            qp_awarded: 0,
            reviewed_at: null,
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        );
      }
      throw new Error(`unexpected fetch: ${url}`);
    });

    const suggestion = await createSuggestion({
      name: "Lekki Conservation Centre",
      areaId: "tarkwa-bay",
      category: "photo",
      reason: "Great photos.",
      hasVisited: true,
    });

    const post = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/api/v1/suggestions"));
    expect(JSON.parse(String((post?.[1] as RequestInit).body))).toEqual({
      name: "Lekki Conservation Centre",
      category: "photography",
      area_id: 13,
      reason: "Great photos.",
      has_visited: true,
    });
    expect(suggestion).toMatchObject({
      id: "sug-1",
      name: "Lekki Conservation Centre",
      areaId: "tarkwa-bay",
      category: "photo",
      status: "pending",
    });
  });

  it("throws when the area slug is unknown", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(regionsBody), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await expect(
      createSuggestion({
        name: "Somewhere",
        areaId: "not-a-real-area",
        category: "food",
        reason: "Why not",
        hasVisited: false,
      }),
    ).rejects.toThrow(/Choose an area/);
  });
});
