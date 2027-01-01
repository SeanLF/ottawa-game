export interface Part {
  name: string;
  done: number;
  all: number;
  essential?: boolean;
  growing?: boolean;
}
export type Phase = "work" | "rehearse" | "open";
export interface Curtain {
  phase: Phase;
  since: number;
  turned: number;
  calm: number;
  share: number;
  missing: string[];
  stood: number;
  grew: number;
}
export const NEAR = 250,
  LATEST = 20_000,
  LAST = 45_000,
  REHEARSAL = 2500,
  STEADY = 4;
const STALLS = 5000,
  SILENT = 15_000,
  SMOOTH = 45;
export const closed = (now: number): Curtain => ({
  phase: "work",
  since: now,
  turned: 0,
  calm: 0,
  share: 0,
  missing: [],
  stood: 0,
  grew: now,
});
const lacking = (parts: readonly Part[]): string[] =>
  parts.filter(({ done, all }) => done < all).map(({ name, done, all }) => `${name} ${done}/${all}`);
export const step = (c: Curtain, now: number, frame: number, parts: readonly Part[]): Curtain => {
  if (c.phase === "open") return c;
  const missing = lacking(parts),
    all = parts.reduce((sum, p) => sum + p.all, 0),
    done = parts.reduce((sum, p) => sum + Math.min(p.done, p.all), 0),
    share = Math.max(c.share, all ? done / all : 0),
    grew = done > c.stood ? now : c.grew,
    stood = done,
    most = now - grew < STALLS ? LAST : LATEST,
    late = now - c.since;
  const heard = now - grew < SILENT,
    essential = parts.some(({ done, all, essential, growing }) => done < all && (essential || (growing && heard)));
  if (c.phase === "work")
    return essential || (missing.length && late < most - REHEARSAL)
      ? { ...c, share, missing, stood, grew }
      : { ...c, phase: "rehearse", turned: now, share, missing, stood, grew };
  const calm = !missing.length && frame < SMOOTH ? c.calm + 1 : 0;
  return {
    ...c,
    calm,
    share,
    missing,
    stood,
    grew,
    phase: !essential && (calm >= STEADY || now - c.turned > REHEARSAL || late > LAST) ? "open" : "rehearse",
  };
};
export const withNeighbours = (cells: readonly [number, number][]): [i: number, j: number][] => {
  const out = new Map<string, [number, number]>();
  for (const [i, j] of cells)
    for (let a = i - 1; a <= i + 1; a += 1) for (let b = j - 1; b <= j + 1; b += 1) out.set(`${a},${b}`, [a, b]);
  for (const [i, j] of [...cells].reverse()) {
    out.delete(`${i},${j}`);
  }
  return [...cells, ...out.values()];
};
export const cellsWithin = (x: number, y: number, far: number, size: number): [i: number, j: number][] => {
  const out: [number, number, number][] = [],
    gap = (v: number, k: number) => Math.max(k * size - v, 0, v - (k + 1) * size);
  for (let i = Math.floor((x - far) / size); i * size <= x + far; i += 1)
    for (let j = Math.floor((y - far) / size); j * size <= y + far; j += 1) {
      if (Math.hypot(gap(x, i), gap(y, j)) <= far)
        out.push([i, j, Math.hypot((i + 0.5) * size - x, (j + 0.5) * size - y)]);
    }
  return out.sort((a, b) => a[2] - b[2]).map(([i, j]) => [i, j]);
};

export const readyAt = (
  cells: readonly [number, number][],
  sourced: (i: number, j: number) => boolean,
  failed: (i: number, j: number) => boolean,
  ready: (i: number, j: number) => number,
): boolean => cells.every(([i, j]) => !sourced(i, j) || failed(i, j) || ready(i, j) > 0);
export const awaited = (
  systems: Iterable<readonly [name: string, done: boolean]>,
  held: ReadonlySet<string>,
  indoors: boolean,
  elsewhere: boolean,
): Part[] =>
  [...systems]
    .filter(([name]) => held.has(name) || (name === "mall" && indoors && !elsewhere))
    .map(([name, done]) => ({
      name,
      all: 1,
      done: Number(done),
      essential: name === "crowd" || (name === "mall" && indoors),
    }));
