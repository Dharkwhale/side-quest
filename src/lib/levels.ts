// The PRD level curve: level n needs 250 × n × (n − 1) / 2 XP in total.

/** Total XP needed to reach a level (level 1 needs 0). */
export function xpForLevel(level: number): number {
  return (250 * level * (level - 1)) / 2;
}

/** The level a player is at with this much XP. */
export function levelForXp(xp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level += 1;
  return level;
}

export interface LevelProgress {
  level: number;
  /** The player's total XP. */
  xp: number;
  /** Total XP needed for the next level. */
  next: number;
  /** Progress from this level to the next, 0 to 1. */
  fraction: number;
}

/** Where a player stands on the way to their next level. */
export function levelProgress(xp: number): LevelProgress {
  const level = levelForXp(xp);
  const start = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, xp, next, fraction: (xp - start) / (next - start) };
}
