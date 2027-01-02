export type Spot = readonly [number, number, number];
export type Chance = () => number;
const SPLITS = 6,
  ROUGH = 0.16,
  FORKS = 5;
const between = (a: Spot, b: Spot, much: number): Spot => [
  a[0] + (b[0] - a[0]) * much,
  a[1] + (b[1] - a[1]) * much,
  a[2] + (b[2] - a[2]) * much,
];
const jagged = (from: Spot, to: Spot, chance: Chance): Spot[] => {
  let line: Spot[] = [from, to],
    off = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) * ROUGH;
  for (let k = 0; k < SPLITS; k += 1) {
    const reach = off;
    line = line.flatMap((p, n): Spot[] => {
      const next = line[n + 1];
      if (!next) return [p];
      const [x, y, z] = between(p, next, 0.5);
      return [p, [x + (chance() - 0.5) * reach, y + (chance() - 0.5) * reach * 0.4, z + (chance() - 0.5) * reach]];
    });
    off *= 0.52;
  }
  return line;
};
const pairs = (line: readonly Spot[]): number[] => line.slice(1).flatMap((p, k) => [...line[k], ...p]);
export const bolt = (from: Spot, to: Spot, chance: Chance): { trunk: number[]; forks: number[] } => {
  const trunk = jagged(from, to, chance),
    long = from[1] - to[1];
  const forks = Array.from({ length: FORKS }, () => {
    const root = trunk[Math.floor((0.15 + chance() * 0.6) * trunk.length)],
      size = long * (0.12 + chance() * 0.2);
    return pairs(
      jagged(
        root,
        [root[0] + (chance() - 0.5) * size * 2, Math.max(to[1], root[1] - size), root[2] + (chance() - 0.5) * size * 2],
        chance,
      ),
    );
  }).flat();
  return { trunk: pairs(trunk), forks };
};
const BEATS = [
  [0, 1],
  [0.09, 0.25],
  [0.2, 0.75],
  [0.75, 0],
] as const;
export const LASTS = 0.75;
export const glowAt = (age: number): number => {
  const next = BEATS.findIndex(([at]) => at > age);
  if (age < 0 || next < 1) return 0;
  const [from, a] = BEATS[next - 1],
    [to, b] = BEATS[next];
  return a + ((b - a) * (age - from)) / (to - from);
};
