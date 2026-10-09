import { describe, expect, it } from "vitest";
import {
  horizontalCurve,
  labelSide,
  miniLayout,
  pct,
  routeLayout,
  verticalCurve,
  worldLayout,
} from "./geometry";

describe("pct", () => {
  it("formats a share to 2 decimal places", () => {
    expect(pct(90, 360)).toBe("25.00%");
    expect(pct(152, 360)).toBe("42.22%");
  });
});

describe("verticalCurve", () => {
  it("bends each segment at the mid y, like the prototype's curve()", () => {
    expect(
      verticalCurve([
        { x: 180, y: 70 },
        { x: 120, y: 198 },
        { x: 250, y: 326 },
      ]),
    ).toBe("M180 70 C180 134 120 134 120 198 C120 262 250 262 250 326");
  });

  it("is a bare move for one point and empty for none", () => {
    expect(verticalCurve([{ x: 1, y: 2 }])).toBe("M1 2");
    expect(verticalCurve([])).toBe("");
  });
});

describe("horizontalCurve", () => {
  it("bends each segment at the mid x, like the prototype's miniMap()", () => {
    expect(
      horizontalCurve([
        { x: 24, y: 22 },
        { x: 92, y: 52 },
      ]),
    ).toBe("M24 22 C58 22 58 52 92 52");
  });
});

describe("routeLayout", () => {
  it("lays out Start, 4 stops and the trophy as bigMap() does", () => {
    const l = routeLayout(4);
    expect(l.width).toBe(360);
    expect(l.height).toBe(798);
    expect(l.start).toEqual({ x: 180, y: 70, deco: { x: 55, y: 122 } });
    expect(l.stops.map(({ x, y }) => [x, y])).toEqual([
      [120, 198],
      [250, 326],
      [105, 454],
      [255, 582],
    ]);
    expect(l.trophy).toMatchObject({ x: 120, y: 710 });
  });

  it("puts decorations on the far side of the road", () => {
    const [left, right] = routeLayout(2).stops;
    expect(left.deco).toEqual({ x: 300, y: 250 });
    expect(right.deco).toEqual({ x: 55, y: 378 });
  });

  it("cycles the stop x positions after six stops", () => {
    const l = routeLayout(7);
    expect(l.stops.map((p) => p.x)).toEqual([120, 250, 105, 255, 120, 245, 120]);
    expect(l.trophy.x).toBe(250);
  });

  it("handles a route with one stop", () => {
    const l = routeLayout(1);
    expect(l.stops).toHaveLength(1);
    expect(l.trophy).toMatchObject({ x: 250, y: 326 });
    expect(l.height).toBe(414);
  });
});

describe("worldLayout", () => {
  it("places a banner, then the group's stops, as placesMap() does", () => {
    const l = worldLayout([2, 1]);
    expect(l.roadStart).toEqual({ x: 180, y: 20 });
    expect(l.banners).toEqual([{ y: 60 }, { y: 352 }]);
    expect(l.items.map((g) => g.map(({ x, y }) => [x, y]))).toEqual([
      [
        [110, 144],
        [250, 248],
      ],
      [[120, 436]],
    ]);
    expect(l.height).toBe(510);
  });

  it("cycles x across groups, not per group", () => {
    const l = worldLayout([4, 3]);
    expect(l.items.flat().map((p) => p.x)).toEqual([110, 250, 120, 240, 100, 260, 110]);
  });

  it("puts decorations 40 below on the far side", () => {
    const [[a, b]] = worldLayout([2]).items;
    expect(a.deco).toEqual({ x: 300, y: 184 });
    expect(b.deco).toEqual({ x: 60, y: 288 });
  });
});

describe("miniLayout", () => {
  it("spreads stops and the trophy across 320 and zig-zags 22/52", () => {
    expect(miniLayout(4)).toEqual([
      { x: 24, y: 22 },
      { x: 92, y: 52 },
      { x: 160, y: 22 },
      { x: 228, y: 52 },
      { x: 296, y: 22 },
    ]);
  });
});

describe("labelSide", () => {
  it("puts the label right of a node on the left half", () => {
    expect(labelSide(120, 360)).toEqual({ left: "45.00%" });
  });

  it("puts the label left of a node on the right half or centre", () => {
    expect(labelSide(250, 360)).toEqual({ right: "42.22%" });
    expect(labelSide(180, 360)).toEqual({ right: "61.67%" });
  });
});
