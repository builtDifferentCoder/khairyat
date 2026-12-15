export const tiers = [
  { start: 1, key: "fresh" }, { start: 7, key: "breathing" },
  { start: 30, key: "sunriser" }, { start: 100, key: "unkillable" },
  { start: 365, key: "immortal" }, { start: 1000, key: "eternal" },
] as const;

export function streakTier(days: number) {
  const index = Math.max(0, tiers.findLastIndex(tier => days >= tier.start));
  const current = tiers[index];
  const next = tiers[index + 1];
  return { current, next, promoted: index > 0 && days === current.start };
}
