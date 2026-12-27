/** How far it is on foot to him from every square metre around him (Dijkstra with buckets, one map for all of them), so that they come round corners and out of alleys. */
export interface Field {
  x: number;
  y: number;
  far: (x: number, y: number) => number;
  way: (x: number, y: number) => number | null;
  open: (x: number, y: number) => boolean;
  ring: (least: number, most: number) => { x: number; y: number; far: number }[];
}
const METRE = 5,
  ACROSS = 7,
  HUGS = 4,
  AHEAD = 4,
  NEVER = 65535;
const STEPS = [
  [1, 0, METRE],
  [-1, 0, METRE],
  [0, 1, METRE],
  [0, -1, METRE],
  [1, 1, ACROSS],
  [1, -1, ACROSS],
  [-1, 1, ACROSS],
  [-1, -1, ACROSS],
] as const;
/** Remembers what is open, and asks again for a small part of it at every new map, because cars and gates move. */
export const kept = (free: (x: number, y: number) => boolean) => {
  const known = new Map<number, boolean>(),
    PARTS = 32,
    FULL = 60000;
  let turn = 0;
  return {
    next: (): void => {
      turn += 1;
      if (known.size > FULL) known.clear();
    },
    free: (x: number, y: number): boolean => {
      const i = Math.floor(x),
        j = Math.floor(y),
        key = (i + 1e6) * 4e6 + j + 1e6,
        was = known.get(key);
      if (was !== undefined && (((i * 7 + j * 13 + turn) % PARTS) + PARTS) % PARTS) return was;
      const now = free(x, y);
      known.set(key, now);
      return now;
    },
  };
};
export const field = (
  free: (x: number, y: number) => boolean,
  x: number,
  y: number,
  radius = 44,
  cell = 1,
  limit = 80,
): Field => {
  const REACH = Math.ceil(radius / cell),
    WIDE = REACH * 2 + 1,
    MOST = Math.ceil((limit * METRE) / cell);
  const i0 = Math.floor(x / cell) - REACH,
    j0 = Math.floor(y / cell) - REACH,
    clear = new Uint8Array(WIDE * WIDE),
    hugs = new Uint8Array(WIDE * WIDE),
    cost = new Uint16Array(WIDE * WIDE).fill(NEVER),
    rows: number[][] = [[REACH * WIDE + REACH]];
  for (let j = 0; j < WIDE; j += 1)
    for (let i = 0; i < WIDE; i += 1) clear[j * WIDE + i] = Number(free((i0 + i + 0.5) * cell, (j0 + j + 0.5) * cell));
  const within = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < WIDE && j < WIDE;
  for (let k = WIDE; k < clear.length - WIDE; k += 1)
    if (!clear[k - 1] || !clear[k + 1] || !clear[k - WIDE] || !clear[k + WIDE]) hugs[k] = HUGS;
  cost[rows[0][0]] = 0;
  for (let far = 0; far < Math.min(rows.length, MOST); far += 1)
    for (const k of rows[far] ?? []) {
      if (cost[k] !== far) continue;
      const i = k % WIDE,
        j = (k - i) / WIDE;
      for (const [a, b, long] of STEPS) {
        const q = k + b * WIDE + a;
        if (!within(i + a, j + b) || !clear[q] || (long === ACROSS && (!clear[k + a] || !clear[k + b * WIDE])))
          continue;
        const next = far + long + hugs[q];
        if (next < cost[q]) {
          cost[q] = next;
          (rows[next] ??= []).push(q);
        }
      }
    }
  const cellOf = (px: number, py: number): number => {
    const i = Math.floor(px / cell) - i0,
      j = Math.floor(py / cell) - j0;
    return within(i, j) ? j * WIDE + i : -1;
  };
  const far = (px: number, py: number): number => {
    const k = cellOf(px, py);
    return k < 0 || cost[k] === NEVER ? Infinity : (cost[k] * cell) / METRE;
  };
  /** Whether the straight way to a square touches nothing shut. */
  const clears = (px: number, py: number, k: number): boolean => {
    const dx = (i0 + (k % WIDE) + 0.5) * cell - px,
      dy = (j0 + Math.floor(k / WIDE) + 0.5) * cell - py,
      n = Math.ceil(Math.hypot(dx, dy) * 4);
    for (let q = 1; q < n; q += 1) {
      const c = cellOf(px + (dx * q) / n, py + (dy * q) / n);
      if (c >= 0 && !clear[c]) return false;
    }
    return true;
  };
  /** Which way to go from there: towards the place a few steps further down that he can walk to in a straight line. */
  const way = (px: number, py: number): number | null => {
    let k = cellOf(px, py);
    if (k < 0 || cost[k] === NEVER) return null;
    for (let step = 0; step < AHEAD; step += 1) {
      const i = k % WIDE,
        j = (k - i) / WIDE;
      let best = k;
      for (const [a, b, long] of STEPS) {
        const q = k + b * WIDE + a;
        if (within(i + a, j + b) && cost[q] < cost[best] && (long === METRE || (clear[k + a] && clear[k + b * WIDE])))
          best = q;
      }
      if (best === k || (step > 0 && !clears(px, py, best))) break;
      k = best;
    }
    const i = k % WIDE,
      j = (k - i) / WIDE,
      dx = (i0 + i + 0.5) * cell - px,
      dy = (j0 + j + 0.5) * cell - py;
    return Math.hypot(dx, dy) < 0.7 * Math.min(1, cell) ? null : Math.atan2(dy, dx);
  };
  const ring = (least: number, most: number): { x: number; y: number; far: number }[] => {
    const out: { x: number; y: number; far: number }[] = [];
    for (let k = 0; k < cost.length; k += 1)
      if (cost[k] >= (least * METRE) / cell && cost[k] <= (most * METRE) / cell)
        out.push({
          x: (i0 + (k % WIDE) + 0.5) * cell,
          y: (j0 + Math.floor(k / WIDE) + 0.5) * cell,
          far: (cost[k] * cell) / METRE,
        });
    return out;
  };
  return {
    x,
    y,
    far,
    way,
    ring,
    open: (px, py) => {
      const k = cellOf(px, py);
      return k < 0 || clear[k] === 1;
    },
  };
};
