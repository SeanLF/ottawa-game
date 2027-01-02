import settings from "./hull-slicing.json" with { type: "json" };
import type { Span } from "./solid-volume.ts";

type Point = readonly [out: number, side: number];
export interface Hull extends Span {
  ring: readonly Point[];
}
export interface Mesh {
  at: ArrayLike<number>;
  index?: ArrayLike<number> | null;
}
export interface Placing {
  out: number;
  side: number;
  up: number;
  turn: number;
  size: number;
}
const {
    low: LOW,
    head: HEAD,
    grain: GRAIN,
    gap: GAP,
    ways: WAYS,
    most: MOST,
    coarse: COARSE,
    grains: GRAINS,
    rise: RISE,
    apart: APART,
    round: ROUND,
    chord: CHORD,
  } = settings,
  FIELDS = 4,
  TRIANGLE = 8,
  WAY = Array.from({ length: WAYS }, (_, k): Point => {
    const a = ((k + 0.5) / WAYS) * Math.PI * 2;
    return [Math.cos(a), Math.sin(a)];
  });
interface Box {
  min: { x: number; y: number; z: number };
  max: { x: number; y: number; z: number };
}
export const reachOf = ({ min, max }: Box, [wide, tall, deep]: readonly [number, number, number], up = 0): number =>
  (up + max.y) * tall < LOW || (up + min.y) * tall > HEAD
    ? 0
    : Math.hypot(Math.max(-min.x, max.x) * wide, Math.max(-min.z, max.z) * deep);
type Corner = [out: number, side: number, up: number];

const cutAt = (ring: readonly Corner[], up: number, way: 1 | -1): Corner[] =>
  ring.flatMap((b, k) => {
    const a = ring[(k || ring.length) - 1],
      from = (a[2] - up) * way,
      to = (b[2] - up) * way,
      u = from / (from - to),
      met: Corner[] = from < 0 === to < 0 ? [] : [[a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, up]];
    return to >= 0 ? [...met, b] : met;
  });

interface Flat {
  at: Float64Array;
  last: number;
}
let held = new Int32Array(0);
const roomFor = (flat: Flat, more: number): void => {
  if (flat.last + more <= flat.at.length) return;
  const wider = new Float64Array(flat.at.length * 2);
  wider.set(flat.at);
  flat.at = wider;
};
const note = (flat: Flat, [a, b, c]: readonly Corner[], bottom: number, top: number): void => {
  roomFor(flat, TRIANGLE);
  const { at, last } = flat;
  at[last] = a[0];
  at[last + 1] = a[1];
  at[last + 2] = b[0];
  at[last + 3] = b[1];
  at[last + 4] = c[0];
  at[last + 5] = c[1];
  at[last + 6] = bottom;
  at[last + 7] = top;
  flat.last += TRIANGLE;
};
const flatten = (flat: Flat, { at, index }: Mesh, { out, side, up, turn, size }: Placing, tall: number): void => {
  const many = index?.length ?? at.length / 3,
    c = Math.cos(turn) * size,
    s = Math.sin(turn) * size,
    least = LOW / tall,
    most = HEAD / tall,
    low = (least - up) / size,
    head = (most - up) / size,
    three: [Corner, Corner, Corner] = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
  const corner = (n: number, to: Corner): number => {
    const k = index ? index[n] : n,
      o = at[k * 3 + 2],
      q = at[k * 3];
    to[0] = out + o * c - q * s;
    to[1] = side + o * s + q * c;
    to[2] = at[k * 3 + 1];
    return to[2];
  };
  for (let k = 0; k + 2 < many; k += 3) {
    const u = corner(k, three[0]),
      v = corner(k + 1, three[1]),
      w = corner(k + 2, three[2]),
      bottom = Math.min(u, v, w),
      top = Math.max(u, v, w);
    if (top < low || bottom > head) continue;
    const from = up + bottom * size,
      to = up + top * size;
    if (bottom >= low && top <= head) {
      note(flat, three, from, to);
      continue;
    }
    for (const one of three) one[2] = up + one[2] * size;
    const kept = cutAt(cutAt(three, least, 1), most, -1);
    for (let n = 2; n < kept.length; n += 1) note(flat, [kept[0], kept[n - 1], kept[n]], from, to);
  }
};
interface Limits {
  west: number;
  south: number;
  across: number;
  along: number;
}
const limitsOf = (at: Float64Array, end: number, step: number, points: number): Limits => {
  let west = Infinity,
    east = -Infinity,
    south = Infinity,
    north = -Infinity;
  for (let k = 0; k < end; k += step)
    for (let q = k; q < k + points * 2; q += 2) {
      west = Math.min(west, at[q]);
      east = Math.max(east, at[q]);
      south = Math.min(south, at[q + 1]);
      north = Math.max(north, at[q + 1]);
    }
  return { west, south, across: east - west, along: north - south };
};
const OUTSIDE = -1;
const flood = (slots: Int32Array, wide: number, cells: number): void => {
  const left: number[] = [];
  const reach = (cell: number): void => {
    if (slots[cell]) return;
    slots[cell] = OUTSIDE;
    left.push(cell);
  };
  for (let x = 0; x < wide; x += 1) {
    reach(x);
    reach(cells - 1 - x);
  }
  for (let start = 0; start < cells; start += wide) {
    reach(start);
    reach(start + wide - 1);
  }
  for (let cell = left.pop(); cell !== undefined; cell = left.pop()) {
    const x = cell % wide;
    if (x) reach(cell - 1);
    if (x < wide - 1) reach(cell + 1);
    if (cell >= wide) reach(cell - wide);
    if (cell + wide < cells) reach(cell + wide);
  }
};
type Put = (x: number, y: number, bottom: number, top: number) => void;
const scatter = (at: Float64Array, k: number, grain: number, put: Put): void => {
  let most = 0,
    q = 0;
  for (let n = 0; n < 6; n += 2) {
    const long = Math.hypot(at[k + ((n + 2) % 6)] - at[k + n], at[k + ((n + 3) % 6)] - at[k + n + 1]);
    if (long <= most) continue;
    most = long;
    q = n;
  }
  if (most <= grain) return;
  const ax = at[k + q],
    ay = at[k + q + 1],
    bx = at[k + ((q + 2) % 6)] - ax,
    by = at[k + ((q + 3) % 6)] - ay,
    cx = at[k + ((q + 4) % 6)] - ax,
    cy = at[k + ((q + 5) % 6)] - ay,
    rows = Math.max(1, Math.ceil(Math.abs(bx * cy - by * cx) / most / grain));
  for (let j = 0; j < rows; j += 1) {
    const t = j / rows,
      n = Math.max(1, Math.ceil((most * (1 - t)) / grain));
    for (let i = 0; i <= n; i += 1) {
      const u = (i / n) * (1 - t);
      put(ax + cx * t + bx * u, ay + cy * t + by * u, at[k + 6], at[k + 7]);
    }
  }
};
const spotsOf = (parts: readonly (readonly [Mesh, Placing])[], tall = 1): Float64Array => {
  const flat: Flat = { at: new Float64Array(1 << 12), last: 0 };
  for (const [mesh, placing] of parts) flatten(flat, mesh, placing, tall);
  if (!flat.last) return new Float64Array(0);
  const { west, south, across, along } = limitsOf(flat.at, flat.last, TRIANGLE, 3),
    grain = Math.min(COARSE, Math.max(GRAIN, Math.max(across, along) / GRAINS)),
    wide = Math.ceil(across / grain) + 2,
    cells = wide * (Math.ceil(along / grain) + 2);
  if (cells > held.length) held = new Int32Array(cells);
  const slots = held,
    spots: Flat = { at: new Float64Array(1 << 12), last: 0 };
  const put: Put = (x, y, bottom, top) => {
    const cell = Math.round((y - south) / grain) * wide + Math.round((x - west) / grain),
      had = slots[cell] - 1;
    if (had >= 0) {
      const { at } = spots;
      if (bottom < at[had + 2]) at[had + 2] = bottom;
      if (top > at[had + 3]) at[had + 3] = top;
      return;
    }
    roomFor(spots, FIELDS);
    const { at, last } = spots;
    slots[cell] = last + 1;
    at[last] = x;
    at[last + 1] = y;
    at[last + 2] = bottom;
    at[last + 3] = top;
    spots.last += FIELDS;
  };
  for (let k = 0; k < flat.last; k += TRIANGLE)
    for (let q = k; q < k + 6; q += 2) put(flat.at[q], flat.at[q + 1], flat.at[k + 6], flat.at[k + 7]);
  for (let k = 0; k < flat.last; k += TRIANGLE) scatter(flat.at, k, grain, put);
  flood(slots, wide, cells);
  for (let cell = 0, beside = 0; cell < cells; cell += 1) {
    if (slots[cell] > 0) beside = slots[cell] - 1;
    if (slots[cell]) continue;
    const { at } = spots;
    put(west + (cell % wide) * grain, south + Math.floor(cell / wide) * grain, at[beside + 2], at[beside + 3]);
  }
  slots.fill(0, 0, cells);
  return spots.at.slice(0, spots.last);
};

export const roundsOf = (ring: readonly Point[]): (readonly [out: number, side: number, r: number])[] => {
  let best = { thick: Infinity, far: 0, least: 0, most: 0, ux: 1, uy: 0 };
  ring.forEach(([ax, ay], k) => {
    const [bx, by] = ring[(k + 1) % ring.length],
      long = Math.hypot(bx - ax, by - ay) || 1,
      ux = (bx - ax) / long,
      uy = (by - ay) / long,
      along = ring.map(([x, y]) => x * ux + y * uy),
      across = ring.map(([x, y]) => y * ux - x * uy),
      low = Math.min(...across),
      thick = Math.max(...across) - low;
    if (thick < best.thick)
      best = { thick, far: low + thick / 2, least: Math.min(...along), most: Math.max(...along), ux, uy };
  });
  const { thick, far, least, most, ux, uy } = best,
    r = thick / 2,
    room = Math.max(0, most - least - 2 * r),
    n = Math.ceil(Math.max(0, room - APART) / (r + APART));
  return Array.from({ length: n + 1 }, (_, k) => {
    const t = (least + most) / 2 + (n ? k / n - 0.5 : 0) * room;
    return [ux * t - uy * far, uy * t + ux * far, r];
  });
};
const ringOf = (at: Float64Array): Point[] => {
  const { across, along } = limitsOf(at, at.length, FIELDS, 1),
    wide = Math.max(GRAIN, across),
    deep = Math.max(GRAIN, along),
    own = WAY.map(([x, y]) => {
      const dx = x / wide,
        dy = y / deep;
      let best = -Infinity,
        found = 0;
      for (let k = 0; k < at.length; k += FIELDS) {
        const far = at[k] * dx + at[k + 1] * dy;
        if (far <= best) continue;
        best = far;
        found = k;
      }
      return found;
    });
  return [...new Set(own)].map((k) => [at[k], at[k + 1]]);
};
const rounded = (at: Float64Array, ring: readonly Point[]): Point[] =>
  ring.flatMap((a, n) => {
    const b = ring[(n + 1) % ring.length],
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      long = Math.hypot(dx, dy);
    if (long < ROUND) return [a];
    let best = CHORD,
      found = -1;
    for (let k = 0; k < at.length; k += FIELDS) {
      const beyond = ((at[k] - a[0]) * dy - (at[k + 1] - a[1]) * dx) / long;
      if (beyond <= best) continue;
      best = beyond;
      found = k;
    }
    return found < 0 ? [a] : [a, [at[found], at[found + 1]]];
  });
interface Cut {
  x: number;
  y: number;
  dx: number;
  dy: number;
}
const widest = (at: Float64Array, ring: readonly Point[]): Cut | null => {
  let best = GAP * 2,
    found: Cut | null = null;
  ring.forEach(([ax, ay], n) => {
    const [bx, by] = ring[(n + 1) % ring.length],
      long = Math.hypot(bx - ax, by - ay);
    if (long <= best) return;
    const dx = (bx - ax) / long,
      dy = (by - ay) / long,
      along: number[] = [];
    for (let k = 0; k < at.length; k += FIELDS) {
      const ox = at[k] - ax,
        oy = at[k + 1] - ay;
      if (Math.abs(oy * dx - ox * dy) <= GAP) along.push(ox * dx + oy * dy);
    }
    along.sort((a, b) => a - b);
    for (let k = 1; k < along.length; k += 1) {
      const wide = along[k] - along[k - 1];
      if (wide <= best) continue;
      best = wide;
      const mid = (along[k] + along[k - 1]) / 2;
      found = { x: ax + dx * mid, y: ay + dy * mid, dx, dy };
    }
  });
  return found;
};
const halves = (at: Float64Array, { x, y, dx, dy }: Cut): [Float64Array, Float64Array] => {
  const one: number[] = [],
    two: number[] = [];
  for (let k = 0; k < at.length; k += FIELDS)
    ((at[k] - x) * dx + (at[k + 1] - y) * dy < 0 ? one : two).push(at[k], at[k + 1], at[k + 2], at[k + 3]);
  return [Float64Array.from(one), Float64Array.from(two)];
};
const spanOf = (at: Float64Array): Span => {
  let bottom = Infinity,
    top = -Infinity;
  for (let k = 0; k < at.length; k += FIELDS) {
    bottom = Math.min(bottom, at[k + 2]);
    top = Math.max(top, at[k + 3]);
  }
  return { bottom, top };
};
export const hulling = function* (
  parts: readonly (readonly [Mesh, Placing])[],
  tall = 1,
): Generator<undefined, readonly Hull[]> {
  const out: Hull[] = [],
    at = spotsOf(parts, tall),
    left = at.length ? [at] : [];
  for (let part = left.pop(); part; part = left.pop()) {
    yield;
    const ring = ringOf(part),
      cut = out.length + left.length < MOST ? widest(part, ring) : null;
    if (cut) left.push(...halves(part, cut));
    else {
      const span = spanOf(part);
      if (span.top * tall > RISE) out.push({ ring: rounded(part, ring), ...span });
    }
  }
  return out;
};
export const hullsOf = (parts: readonly (readonly [Mesh, Placing])[], tall?: number): readonly Hull[] => {
  const work = hulling(parts, tall);
  let now = work.next();
  while (!now.done) now = work.next();
  return now.value;
};
