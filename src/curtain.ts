export interface Part { name: string; done: number; all: number }
/** "work": the city is covered and nothing is drawn. "rehearse": still covered, but drawn, so that the first frames he sees are not the first ones. */
export type Phase = "work" | "rehearse" | "open";
export interface Curtain { phase: Phase; since: number; turned: number; calm: number; share: number; missing: string[] }
export const NEAR = 250, LATEST = 20_000, REHEARSAL = 2500, SMOOTH = 45, STEADY = 4;
export const closed = (now: number): Curtain => ({ phase: "work", since: now, turned: 0, calm: 0, share: 0, missing: [] });
const lacking = (parts: readonly Part[]): string[] => parts.filter(({ done, all }) => done < all).map(({ name, done, all }) => `${name} ${done}/${all}`);
export const step = (c: Curtain, now: number, frame: number, parts: readonly Part[]): Curtain => {
  if (c.phase === "open") return c;
  const missing = lacking(parts), all = parts.reduce((sum, p) => sum + p.all, 0), done = parts.reduce((sum, p) => sum + Math.min(p.done, p.all), 0), share = Math.max(c.share, all ? done / all : 0), late = now - c.since;
  if (c.phase === "work") return missing.length && late < LATEST - REHEARSAL ? { ...c, share, missing } : { ...c, phase: "rehearse", turned: now, share, missing };
  const calm = !missing.length && frame < SMOOTH ? c.calm + 1 : 0;
  return { ...c, calm, share, missing, phase: calm >= STEADY || now - c.turned > REHEARSAL || late > LATEST ? "open" : "rehearse" };
};
/** These cells and all that touch them: a house next to a cell that is not loaded yet would get windows on a side where a neighbour stands. */
export const withNeighbours = (cells: readonly [number, number][]): [i: number, j: number][] => {
  const out = new Map<string, [number, number]>();
  for (const [i, j] of cells) for (let a = i - 1; a <= i + 1; a += 1) for (let b = j - 1; b <= j + 1; b += 1) out.set(`${a},${b}`, [a, b]);
  for (const [i, j] of [...cells].reverse()) { out.delete(`${i},${j}`); }
  return [...cells, ...out.values()];
};
/** The cells of a grid that begin within `far` metres of a place, the nearest first. */
export const cellsWithin = (x: number, y: number, far: number, size: number): [i: number, j: number][] => {
  const out: [number, number, number][] = [], gap = (v: number, k: number) => Math.max(k * size - v, 0, v - (k + 1) * size);
  for (let i = Math.floor((x - far) / size); i * size <= x + far; i += 1) for (let j = Math.floor((y - far) / size); j * size <= y + far; j += 1) {
    if (Math.hypot(gap(x, i), gap(y, j)) <= far) out.push([i, j, Math.hypot((i + 0.5) * size - x, (j + 0.5) * size - y)]);
  }
  return out.sort((a, b) => a[2] - b[2]).map(([i, j]) => [i, j]);
};
