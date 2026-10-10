import { describe, expect, it } from "vitest";
import { levelForXp, levelProgress, xpForLevel } from "./levels";

describe("level curve", () => {
  it("needs 250 × n × (n − 1) / 2 XP per level", () => {
    expect([1, 2, 3, 4].map(xpForLevel)).toEqual([0, 250, 750, 1500]);
  });

  it("places XP on the right level at the boundaries", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(249)).toBe(1);
    expect(levelForXp(250)).toBe(2);
    expect(levelForXp(750)).toBe(3);
    expect(levelForXp(1499)).toBe(3);
  });

  it("reports progress to the next level", () => {
    const progress = levelProgress(1280);
    expect(progress).toMatchObject({ level: 3, xp: 1280, next: 1500 });
    expect(progress.fraction).toBeCloseTo(530 / 750);
    expect(levelProgress(750).fraction).toBe(0);
  });
});
