import type { Water } from "./helm.ts";

interface Spot {
  x: number;
  y: number;
}
export interface Flooded {
  /** Where to steer from here to come nearer to him, or away from him: a place on the water that lies ahead without a corner between. */ toward: (
    from: Spot,
    away?: boolean,
  ) => Spot | null /** The places that lie so far from him along the water, each with the way that leads to him. */;
  between: (least: number, most: number) => (Spot & { face: number; far: number })[];
}
const AROUND = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ] as const,
  CORNERS = [...AROUND, [1, 1], [-1, 1], [-1, -1], [1, -1]] as const,
  KEPT = 160000,
  AHEAD = 14,
  NEAR = 5;
/** How far every place on the water around him is, along the water. It is found a few places at a time, so that no picture waits for it. */
export const flooding = (
  water: Water,
  {
    cell,
    reach,
    each,
    again,
  }: {
    /** Metres between two places. */ cell: number;
    reach: number /** So many places are asked for in one step. */;
    each: number /** Seconds until it is found anew. */;
    again: number;
  },
) => {
  const known = new Map<number, boolean>(),
    key = (i: number, k: number): number => (i + 32768) * 65536 + k + 32768,
    on = (v: number): number => Math.round(v / cell);
  let asked = 0,
    ready: Map<number, number> | null = null,
    work: { far: Map<number, number>; queue: [number, number][]; at: number; from: [number, number] } | null = null,
    found = -Infinity;
  /** In half places, so that a pier that lies between two of them is not overlooked. */
  const open = (i: number, k: number): boolean => {
    const id = key(i, k),
      had = known.get(id);
    if (had !== undefined) return had;
    if (known.size > KEPT) known.clear();
    asked += 1;
    const is = water((i * cell) / 2, (k * cell) / 2) !== null;
    known.set(id, is);
    return is;
  };
  const once =
    (had: Map<number, boolean>, is: (i: number, k: number) => boolean) =>
    (i: number, k: number): boolean => {
      const id = key(i, k);
      let was = had.get(id);
      if (was === undefined) {
        if (had.size > KEPT) had.clear();
        had.set(id, (was = is(i, k)));
      }
      return was;
    };
  const wet = once(new Map(), (i, k) => open(i * 2, k * 2) && AROUND.every(([a, b]) => open(i * 2 + a, k * 2 + b)));
  /** Room for a boat on every side. Only there does a way go. */
  const wide = once(new Map(), (i, k) => CORNERS.every(([a, b]) => wet(i + a, k + b)));
  const nearest = ({ x, y }: Spot, is: (i: number, k: number) => boolean, most: number): [number, number] | null => {
    const i = on(x),
      k = on(y);
    for (let r = 0; r <= most; r += 1)
      for (let a = -r; a <= r; a += 1)
        for (let b = -r; b <= r; b += 1)
          if (Math.max(Math.abs(a), Math.abs(b)) === r && is(i + a, k + b)) return [i + a, k + b];
    return null;
  };
  const straight = (from: Spot, i: number, k: number): boolean => {
    const dx = i * cell - from.x,
      dy = k * cell - from.y,
      n = Math.ceil(Math.hypot(dx, dy) / cell);
    for (let q = 1; q <= n; q += 1) {
      const a = on(from.x + (dx * q) / n),
        b = on(from.y + (dy * q) / n);
      if (!wet(a, b) || (q < n && q > 1 && !wide(a, b))) return false;
    }
    return true;
  };
  const field: Flooded = {
    toward: (from, away = false) => {
      const all = ready;
      if (!all) return null;
      const has = (a: number, b: number): boolean => all.has(key(a, b)),
        begins = nearest(from, (a, b) => has(a, b) && straight(from, a, b), NEAR) ?? nearest(from, has, NEAR);
      if (!begins) return null;
      let [i, k] = begins,
        here = all.get(key(i, k)) ?? 0,
        best: Spot | null = i === on(from.x) && k === on(from.y) ? null : { x: i * cell, y: k * cell };
      for (let q = 0; q < AHEAD; q += 1) {
        let next: [number, number, number] | null = null;
        for (const [a, b] of CORNERS) {
          const far = all.get(key(i + a, k + b));
          if (far === undefined || (away ? far <= here : far >= here)) continue;
          if (!next || (away ? far > next[2] : far < next[2])) next = [i + a, k + b, far];
        }
        if (!next || (best && !straight(from, next[0], next[1]))) break;
        [i, k, here] = next;
        best = { x: i * cell, y: k * cell };
      }
      return best;
    },
    between: (least, most) => {
      const out: (Spot & { face: number; far: number })[] = [];
      for (const [id, steps] of ready ?? []) {
        const far = steps * cell;
        if (far < least || far > most) continue;
        const i = Math.floor(id / 65536) - 32768,
          k = (id % 65536) - 32768;
        const at = { x: i * cell, y: k * cell },
          to = field.toward(at);
        if (to) out.push({ ...at, far, face: Math.atan2(to.y - at.y, to.x - at.x) });
      }
      return out;
    },
  };
  return {
    field,
    /** One step of the search from where he is. */
    step: (him: Spot, t: number): void => {
      if (!work) {
        if (t - found < again) return;
        asked = 0;
        const from = nearest(him, wide, AHEAD);
        found = t;
        if (!from) {
          ready = null;
          return;
        }
        work = { far: new Map([[key(...from), 0]]), queue: [from], at: 0, from };
      }
      asked = 0;
      const { far, queue, from } = work,
        most = reach / cell;
      for (let n = 0; work.at < queue.length && asked < each && n < each * 3; n += 1) {
        const [i, k] = queue[work.at],
          steps = (far.get(key(i, k)) ?? 0) + 1;
        work.at += 1;
        for (const [a, b] of AROUND) {
          const p = i + a,
            q = k + b,
            id = key(p, q);
          if (!far.has(id) && Math.hypot(p - from[0], q - from[1]) < most && wide(p, q)) {
            far.set(id, steps);
            queue.push([p, q]);
          }
        }
      }
      if (work.at >= queue.length) {
        ready = far;
        work = null;
        found = t;
      }
    },
    drops: (): void => {
      ready = work = null;
      found = -Infinity;
    },
  };
};
