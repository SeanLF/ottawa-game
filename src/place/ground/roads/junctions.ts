import { beside, trimmed } from "./road-network.ts";

export interface Line {
  at: number[];
  far: number[];
}
export interface Gate {
  knot: number;
  edge: number;
  a: number;
  b: number;
  from: string;
  exit: string;
  light: number;
  bonus: number;
  asked: number;
  first: number;
  open: number;
  shut: number;
  given: number;
  right: boolean;
  merge: boolean;
  late: boolean;
  held: boolean;
  trace: number[] | null;
}
export interface Mover {
  path: Line;
  s: number;
  v: number;
  front: number;
  rear: number;
  wide: number;
  wait: number;
  gates: Gate[];
  seen: number;
  z: number;
  by: unknown;
}
export interface Road {
  ends: [number, number];
  lanes: [forth: number, back: number];
  long: number;
  at: number[];
  rank: number;
  wide: number;
  up: boolean;
}
interface Box {
  x: number;
  y: number;
  r: number;
  knot: number;
  light: number;
}
export interface Boxes {
  at: (x: number, y: number) => Box | null;
  top: Map<number, number>;
  tight: Set<number>;
  merges: Set<number>;
}
export interface May {
  green: (m: Mover, g: Gate) => boolean;
  room: (m: Mover, g: Gate) => boolean;
  clear: (m: Mover, g: Gate) => boolean;
}
export const TAPER = 14;
const STORE = 14,
  ASIDE = 0.5,
  BESIDE = 0.9,
  PAIR = 1.12,
  STRAIGHT = 0.95,
  ACROSS = 0.7,
  SWING = 0.95;
const STRIDE = 1.4,
  BACK = 12,
  GRID = 32,
  JOIN = 4,
  SPOT = 2.5,
  BODY = 2.3,
  SLIM = 1,
  LEFT = 3,
  YIELD = 8,
  TAIL = 4,
  PATIENT = 40,
  AFTER = 4,
  LINE = 3,
  MINOR = 2,
  ALIKE = 0.85;

const usable = (w: Road, trim: number[]): number => w.long - trim[w.ends[0]] - trim[w.ends[1]];
export const spotOn = ({ at, far }: Line, s: number, to: [x: number, y: number] = [0, 0]): [x: number, y: number] => {
  let k = 1;
  while (k < far.length - 1 && far[k] < s) k += 1;
  const t = (s - far[k - 1]) / (far[k] - far[k - 1] || 1);
  to[0] = at[k * 2 - 2] + (at[k * 2] - at[k * 2 - 2]) * t;
  to[1] = at[k * 2 - 1] + (at[k * 2 + 1] - at[k * 2 - 1]) * t;
  return to;
};
const cellAt = (x: number, y: number): number => (Math.floor(x / BODY) + 8192) * 16384 + Math.floor(y / BODY) + 8192;
const slotOf = (key: number, bits: number): number => Math.imul(key, 0x9e3779b1) >>> (32 - bits);
interface Samples {
  xs: Float64Array;
  ys: Float64Array;
  dxs: Float64Array;
  dys: Float64Array;
  ways: Int32Array;
  prev: Int32Array;
  keys: Float64Array;
  last: Int32Array;
  order: Int32Array;
  bits: number;
  mask: number;
  count: number;
  unique: number;
}
const rehash = (s: Samples, bits: number): void => {
  const size = 1 << bits,
    keys = new Float64Array(size).fill(Number.NaN),
    last = new Int32Array(size),
    mask = size - 1;
  for (let oi = 0; oi < s.unique; oi += 1) {
    const p = s.last[s.order[oi]],
      key = cellAt(s.xs[p], s.ys[p]);
    let slot = slotOf(key, bits);
    while (!Number.isNaN(keys[slot]) && keys[slot] !== key) slot = (slot + 1) & mask;
    keys[slot] = key;
    last[slot] = p;
    s.order[oi] = slot;
  }
  s.keys = keys;
  s.last = last;
  s.bits = bits;
  s.mask = mask;
};
const growSamples = (s: Samples): void => {
  const cap = s.xs.length * 2,
    xs = new Float64Array(cap),
    ys = new Float64Array(cap),
    dxs = new Float64Array(cap),
    dys = new Float64Array(cap),
    ways = new Int32Array(cap),
    prev = new Int32Array(cap),
    order = new Int32Array(cap);
  xs.set(s.xs);
  ys.set(s.ys);
  dxs.set(s.dxs);
  dys.set(s.dys);
  ways.set(s.ways);
  prev.set(s.prev);
  order.set(s.order);
  Object.assign(s, { xs, ys, dxs, dys, ways, prev, order });
  if (s.unique * 2 >= s.keys.length) rehash(s, s.bits + 1);
};
function* collectSamples(roads: Road[], trim: number[]): Generator<void, Samples> {
  const cap = Math.max(64, Math.ceil(roads.reduce((sum, w) => sum + ((w.lanes[0] + w.lanes[1]) * w.long) / 2, 0)));
  let bits = 1;
  while (1 << bits < cap * 1.3 + 8) bits += 1;
  const size = 1 << bits,
    s: Samples = {
      xs: new Float64Array(cap),
      ys: new Float64Array(cap),
      dxs: new Float64Array(cap),
      dys: new Float64Array(cap),
      ways: new Int32Array(cap),
      prev: new Int32Array(cap),
      keys: new Float64Array(size).fill(Number.NaN),
      last: new Int32Array(size),
      order: new Int32Array(cap),
      bits,
      mask: size - 1,
      count: 0,
      unique: 0,
    };
  for (const [k, w] of roads.entries()) {
    if (k % 40 === 39) yield;
    const lanes = w.lanes[0] + w.lanes[1];
    for (let lane = 0; lane < lanes; lane += 1) {
      const line = trimmed(beside(w.at, (lane + 0.5 - lanes / 2) * w.wide), trim[w.ends[0]], trim[w.ends[1]]);
      for (let q = 2; q < line.length; q += 2) {
        const ux = line[q] - line[q - 2],
          uy = line[q + 1] - line[q - 1],
          len = Math.hypot(ux, uy),
          l = len || 1,
          n = Math.max(1, Math.ceil(len / 2));
        for (let p = 0; p < n; p += 1) {
          const x = line[q - 2] + (ux * p) / n,
            y = line[q - 1] + (uy * p) / n,
            c = cellAt(x, y);
          if (s.count === s.xs.length) growSamples(s);
          const i = s.count;
          s.xs[i] = x;
          s.ys[i] = y;
          s.dxs[i] = ux / l;
          s.dys[i] = uy / l;
          s.ways[i] = k;
          let slot = slotOf(c, s.bits);
          while (!Number.isNaN(s.keys[slot]) && s.keys[slot] !== c) slot = (slot + 1) & s.mask;
          if (s.keys[slot] !== c) {
            s.keys[slot] = c;
            s.last[slot] = -1;
            s.order[s.unique] = slot;
            s.unique += 1;
          }
          s.prev[i] = s.last[slot];
          s.last[slot] = i;
          s.count = i + 1;
        }
      }
    }
  }
  return s;
}
export function* seek(roads: Road[], trim: number[]): Generator<void, [x: number, y: number][]> {
  const s = yield* collectSamples(roads, trim),
    out: [number, number][] = [],
    stack: number[] = [];
  let done = 0;
  for (let oi = 0; oi < s.unique; oi += 1) {
    stack.length = 0;
    for (let p = s.last[s.order[oi]]; p !== -1; p = s.prev[p]) stack.push(p);
    for (let h = stack.length - 1; h >= 0; h -= 1) {
      const own = stack[h],
        x = s.xs[own],
        y = s.ys[own],
        k = s.ways[own],
        dx = s.dxs[own],
        dy = s.dys[own],
        rk = roads[k];
      if ((done += 1) % 2000 === 0) yield;
      let hit = false;
      for (let i = -1; i < 2 && !hit; i += 1)
        for (let j = -1; j < 2 && !hit; j += 1) {
          const nearKey = cellAt(x + i * BODY, y + j * BODY);
          let slot = slotOf(nearKey, s.bits);
          while (!Number.isNaN(s.keys[slot]) && s.keys[slot] !== nearKey) slot = (slot + 1) & s.mask;
          if (s.keys[slot] !== nearKey) continue;
          for (let q = s.last[slot]; q !== -1 && !hit; q = s.prev[q]) {
            const u = s.xs[q],
              v = s.ys[q],
              o = s.ways[q],
              ex = s.dxs[q],
              ey = s.dys[q],
              ro = roads[o];
            if (
              o !== k &&
              ro.up === rk.up &&
              Math.hypot(u - x, v - y) < BODY &&
              (Math.min(ro.rank, rk.rank) >= 0 || (ro.rank !== rk.rank && Math.abs(dx * ex + dy * ey) < ACROSS)) &&
              !ro.ends.some((n) => !trim[n] && rk.ends.includes(n))
            )
              hit = true;
          }
        }
      if (hit) out.push([x, y]);
    }
  }
  return out;
}
export const overlaps = (roads: Road[], trim: number[]): [x: number, y: number][] => {
  const work = seek(roads, trim);
  while (true) {
    const step = work.next();
    if (step.done) return step.value;
  }
};
const narrows = (roads: Road[], trim: number[]): Set<number> => {
  const out = new Set<number>(),
    met: number[] = [],
    first = new Int32Array(trim.length).fill(-1),
    second = new Int32Array(trim.length).fill(-1),
    count = new Uint8Array(trim.length);
  for (let k = 0; k < roads.length; k += 1) {
    const w = roads[k];
    if (w.rank < 0) continue;
    for (let end = 0; end < 2; end += 1) {
      const n = w.ends[end],
        arm = k * 2 + end;
      if (count[n] === 0) {
        first[n] = arm;
        met.push(n);
      } else if (count[n] === 1) second[n] = arm;
      if (count[n] < 3) count[n] += 1;
    }
  }
  for (const n of met) {
    if (trim[n] || count[n] !== 2) continue;
    const a = roads[first[n] >> 1],
      x = first[n] & 1,
      b = roads[second[n] >> 1],
      y = second[n] & 1;
    if (
      (a.lanes[x ? 0 : 1] > b.lanes[y ? 1 : 0] && b.lanes[y ? 1 : 0] > 0) ||
      (b.lanes[y ? 0 : 1] > a.lanes[x ? 1 : 0] && a.lanes[x ? 1 : 0] > 0)
    )
      out.add(n);
  }
  return out;
};
const cellKey = (i: number, j: number): number => (i + 32768) * 65536 + (j + 32768);
export const boxes = (
  roads: Road[],
  trim: number[],
  lights: [x: number, y: number, r: number, axis: number][],
  shared = overlaps(roads, trim),
): Boxes => {
  const boss = trim.map((_, k) => k),
    root = (k: number): number => {
      let q = k;
      while (boss[q] !== q) q = boss[q];
      return q;
    },
    px = new Float64Array(trim.length),
    py = new Float64Array(trim.length),
    seen = new Uint8Array(trim.length),
    spotOrder: number[] = [],
    lit = new Int32Array(trim.length).fill(-1),
    all: Box[] = [],
    grid = new Map<number, Box[]>(),
    top = new Map<number, number>(),
    put = (n: number, x: number, y: number) => {
      px[n] = x;
      py[n] = y;
      if (!seen[n]) {
        seen[n] = 1;
        spotOrder.push(n);
      }
    };
  for (const { ends, at, rank } of roads)
    if (rank >= 0) {
      put(ends[0], at[0], at[1]);
      put(ends[1], at[at.length - 2], at[at.length - 1]);
    }
  lights.forEach(([x, y, r], k) => {
    let first = -1;
    for (const n of spotOrder)
      if (trim[n] > 0 && Math.hypot(px[n] - x, py[n] - y) < r) {
        lit[n] = k;
        if (first < 0) first = n;
        else boss[root(n)] = root(first);
      }
    if (first >= 0) all.push({ x, y, r, knot: first, light: k });
  });
  for (const w of roads)
    if (w.rank >= 0 && trim[w.ends[0]] > 0 && trim[w.ends[1]] > 0 && usable(w, trim) < STORE + JOIN)
      boss[root(w.ends[0])] = root(w.ends[1]);
  for (const n of spotOrder) if (trim[n] > 0) all.push({ x: px[n], y: py[n], r: trim[n], knot: n, light: lit[n] });
  const taper = new Set<Box>();
  for (const n of narrows(roads, trim)) {
    const b: Box = { x: px[n], y: py[n], r: TAPER, knot: n, light: -1 };
    taper.add(b);
    all.push(b);
  }
  for (const [x, y] of shared) {
    boss.push(boss.length);
    all.push({ x, y, r: SPOT, knot: boss.length - 1, light: -1 });
  }
  for (const b of all)
    for (let i = Math.floor((b.x - b.r) / GRID); i <= Math.floor((b.x + b.r) / GRID); i += 1)
      for (let j = Math.floor((b.y - b.r) / GRID); j <= Math.floor((b.y + b.r) / GRID); j += 1) {
        const c = cellKey(i, j),
          had = grid.get(c);
        if (had) had.push(b);
        else grid.set(c, [b]);
      }
  for (const list of grid.values())
    for (const a of list)
      if (a.r === SPOT)
        for (const b of list)
          if (root(a.knot) !== root(b.knot) && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r)
            boss[root(a.knot)] = root(b.knot);
  for (const b of all) b.knot = root(b.knot);
  for (const { ends, rank } of roads) for (const e of ends) top.set(root(e), Math.max(top.get(root(e)) ?? 0, rank));
  const tight = new Set<number>();
  for (let k = 0; k < roads.length; k += 1) {
    const w = roads[k];
    if (w.rank >= 0 && root(w.ends[0]) === root(w.ends[1]) && usable(w, trim) < STORE + JOIN) tight.add(k);
  }
  const busy = new Set<number>(),
    merges = new Set<number>();
  for (const b of all) if (!taper.has(b)) busy.add(b.knot);
  for (const b of taper) if (!busy.has(b.knot)) merges.add(b.knot);
  return {
    top,
    tight,
    merges,
    at: (x, y) => {
      let best: Box | null = null;
      for (const b of grid.get(cellKey(Math.floor(x / GRID), Math.floor(y / GRID))) ?? [])
        if (Math.hypot(b.x - x, b.y - y) < b.r && (!best || b.light > best.light)) best = b;
      return best;
    },
  };
};
export const apart = (rise: number, far: number): boolean => Math.abs(rise) > 1.8 + 0.07 * far;
export const traced = (m: Mover, g: Gate): number[] => {
  if (g.trace) return g.trace;
  const out: number[] = [],
    end = Math.min(g.b + AFTER, m.path.far[m.path.far.length - 1]),
    n = Math.max(1, Math.ceil((end - g.a) / STRIDE));
  for (let k = 0; k <= n; k += 1) {
    const s = g.a + ((end - g.a) * k) / n;
    out.push(s, ...spotOn(m.path, s));
  }
  return (g.trace = out);
};
const along = (t: number[], k: number): [number, number] => {
  const j = Math.min(k, t.length - 6),
    x = t[j + 4] - t[j + 1],
    y = t[j + 5] - t[j + 2],
    l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};
const alike = ([a, b]: [number, number], [c, d]: [number, number]): boolean => a * c + b * d > ALIKE;
const close = (m: Mover, o: Mover): number =>
  ((m.wide + o.wide) / 2) * (Math.min(m.wide, o.wide) < SLIM ? BESIDE : PAIR);
const agree = (a: number[], k: number, b: number[], j: number): number => {
  const p = Math.min(k, a.length - 6),
    q = Math.min(j, b.length - 6),
    x = a[p + 4] - a[p + 1],
    y = a[p + 5] - a[p + 2],
    u = b[q + 4] - b[q + 1],
    v = b[q + 5] - b[q + 2];
  return (x * u + y * v) / ((Math.hypot(x, y) || 1) * (Math.hypot(u, v) || 1));
};
const straight = (t: number[], k: number): boolean => agree(t, Math.max(0, k - 6), t, k + 6) > STRAIGHT;
const inWay = (m: Mover, g: Gate, o: Mover): boolean => {
  const room = (m.wide + o.wide) / 2 + 0.2;
  for (let s = m.s + m.front - 1; s <= g.b; s += 1) {
    const [x, y] = spotOn(m.path, s);
    for (let e = o.rear; e <= o.front; e += 1) {
      const [u, v] = spotOn(o.path, o.s + e);
      if (Math.abs(u - x) < room && Math.hypot(u - x, v - y) < room) return true;
    }
  }
  return false;
};
const crosses = (m: Mover, g: Gate, o: Mover, h: Gate): boolean => {
  if (g.from === h.from) return false;
  const a = traced(m, g),
    b = traced(o, h),
    room = (m.wide + o.wide) / 2 + SWING,
    slim = close(m, o),
    mine = m.s + m.rear - 0.5,
    theirs = o.s + o.rear - 0.5;
  for (let j = 0; j < b.length; j += 3)
    if (b[j] > theirs)
      for (let k = 0; k < a.length; k += 3) {
        if (a[k] <= mine || Math.abs(a[k + 1] - b[j + 1]) >= room) continue;
        const gap = Math.hypot(a[k + 1] - b[j + 1], a[k + 2] - b[j + 2]);
        if (gap >= room) continue;
        const calm = straight(a, k) && straight(b, j);
        if (gap < (!calm ? room : agree(a, k, b, j) > ALIKE ? slim : room - SWING + ASIDE)) return true;
      }
  return false;
};
const intrudes = (m: Mover, g: Gate, o: Mover, h: Gate): number => {
  if (g.from === h.from) return 0;
  const b = traced(o, h),
    room = (m.wide + o.wide) / 2 + ASIDE,
    least = Math.max(0, g.a - BACK, (m.gates[m.gates.indexOf(g) - 1]?.b ?? -STORE) + STORE);
  for (let s = least; s < g.a; s += 0.8) {
    const [x, y] = spotOn(m.path, s),
      [u, v] = spotOn(m.path, s + 1),
      way: [number, number] = [u - x, v - y];
    for (let k = 0; k < b.length; k += 3) {
      const gap = Math.hypot(x - b[k + 1], y - b[k + 2]);
      if (gap < room && (gap < close(m, o) || !alike(way, along(b, k)))) return g.a - s + 0.8;
    }
  }
  return 0;
};
export const mark = (
  m: Mover,
  { at, top, merges }: Boxes,
  leg: { from: string; to: string; rank: number; turn: number },
  back: Map<string, number>,
): void => {
  const end = m.path.far[m.path.far.length - 1];
  for (let s = m.seen; s <= end; s += 1) {
    const box = at(...spotOn(m.path, s)),
      last = m.gates.at(-1);
    m.seen = s + 1;
    if (!box) continue;
    if (last && last.knot === box.knot && s - last.b < STORE + JOIN) {
      last.b = s;
      last.trace = null;
      last.exit = leg.to;
      if (last.light < 0) last.light = box.light;
      continue;
    }
    const from = s < leg.turn ? leg.from : leg.to,
      least = last ? last.b + STORE : 0;
    m.gates.push({
      knot: box.knot,
      edge: s,
      a: Math.max(Math.min(s, least), s - (back.get(from) ?? 0)),
      b: s,
      from,
      exit: leg.to,
      light: box.light,
      bonus: ((top.get(box.knot) ?? 0) - Math.max(0, leg.rank)) * MINOR,
      asked: 0,
      first: 0,
      open: 0,
      shut: 0,
      given: 0,
      right: false,
      merge: merges.has(box.knot),
      late: false,
      held: false,
      trace: null,
    });
  }
};
export const pocket = (m: Mover, { at }: Boxes): boolean => {
  for (let s = Math.max(0, m.s + m.rear - 1); s < m.s + m.front + 3; s += 1) if (at(...spotOn(m.path, s))) return true;
  const next = m.gates[0];
  if (!next) return false;
  let from = 0;
  for (let s = 0; s < next.edge - 1; s += 1) if (at(...spotOn(m.path, s))) from = s;
  return next.edge - from < STORE + JOIN || m.s + m.rear < from || next.a - m.s - m.front < 3;
};
const bend = (m: Mover, g: Gate): number => {
  const [ax, ay] = spotOn(m.path, g.a - 1),
    [bx, by] = spotOn(m.path, g.a),
    [cx, cy] = spotOn(m.path, g.b - 1),
    [dx, dy] = spotOn(m.path, g.b);
  return (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
};
export type Turn = "left" | "on" | "right";
export const turning = (straight: number, cross: number): Turn =>
  straight > 0.7 ? "on" : cross > 0 ? "left" : "right";
export interface Arm {
  turn: Turn;
  many: number;
}
const ARROW: Record<Turn, number> = { left: 1, on: 2, right: 4 };
export const allowed = (few: number, arms: Arm[], painted: number[] = []): Turn[][] => {
  const has = (t: Turn) => arms.some((a) => a.turn === t),
    turns = (["left", "on", "right"] as const).filter(has),
    out = Math.max(0, ...arms.filter((a) => a.turn === "on").map((a) => a.many)),
    spare = Math.max(0, few - out),
    left = !has("left") ? 0 : has("right") ? Math.floor(spare / 2) : spare;
  const own = (lane: number): Turn[] =>
    turns.filter((t) =>
      !has("on")
        ? turns.length === 1 || (t === "left" ? lane < Math.ceil(few / 2) : lane >= Math.floor(few / 2))
        : t === "left"
          ? lane < Math.max(1, left)
          : t === "right"
            ? lane >= few - Math.max(1, spare - left)
            : lane >= left && lane < left + out,
    );
  return Array.from({ length: few }, (_, lane) => {
    const arrows = turns.filter((t) => (painted[lane] ?? 0) & ARROW[t]),
      free = own(lane);
    return arrows.length ? arrows : free.length ? free : has("on") ? ["on"] : [...turns];
  });
};
export const exit = (
  lane: number,
  sets: Turn[][],
  turn: Turn,
  many: number,
  full: (lane: number) => number,
): number => {
  const same = sets.flatMap((s, k) => (s.includes(turn) ? [k] : [])),
    k = Math.max(0, same.indexOf(lane)),
    n = Math.max(1, same.length);
  if (n > many) return Math.min(k, many - 1);
  const first = Math.floor((k * many) / n),
    may = Array.from({ length: Math.floor(((k + 1) * many) / n) - first }, (_, q) => first + q);
  return may.reduce((best, q) => (full(q) < full(best) ? q : best));
};
export const nextGate = (m: Mover): Gate | undefined => m.gates.find((g) => !g.held);

const nearer = (o: { m: Mover; g: Gate }, c: { m: Mover; g: Gate }): boolean =>
  o.g.edge - o.m.s - o.m.front < c.g.edge - c.m.s - c.m.front;
interface Call {
  m: Mover;
  g: Gate;
  off: number;
  open: boolean;
}
const pool: Call[] = [],
  fresh: Call[] = [],
  claims: Call[] = [],
  NOBODY: readonly Call[] = [];
let used = 0;
const call = (m: Mover, g: Gate, off: number): Call => {
  const c = (pool[used] ??= { m, g, off, open: false });
  used += 1;
  c.m = m;
  c.g = g;
  c.off = off;
  c.open = false;
  return c;
};
const lists = () => {
  const by = new Map<number, Call[]>(),
    knots: number[] = [];
  return {
    knots,
    clear: (): void => {
      for (const k of knots) (by.get(k) as Call[]).length = 0;
      knots.length = 0;
    },
    of: (knot: number): readonly Call[] => by.get(knot) ?? NOBODY,
    put: (c: Call): void => {
      let l = by.get(c.g.knot);
      if (!l) {
        l = [];
        by.set(c.g.knot, l);
      }
      if (!l.length) knots.push(c.g.knot);
      l.push(c);
    },
    sort: (knot: number, order: (p: Call, q: Call) => number): readonly Call[] => (by.get(knot) as Call[]).sort(order),
  };
};
const inside = lists(),
  asking = lists();
const since = ({ g }: Call, now: number): number => Math.max(g.asked, g.open) + (now - g.first > PATIENT ? 0 : g.bonus);
const opens = ({ m, g }: Call, now: number, may: May): boolean => {
  if (may.green(m, g)) {
    g.open ||= now;
    g.shut = 0;
    return true;
  }
  if (g.open) g.shut ||= now;
  if (now - g.shut > TAIL) g.open = 0;
  return g.open > 0 && g.bonus >= YIELD && m.wait > TAIL;
};
const behind = (c: Call, calls: readonly Call[]): boolean => {
  for (const o of calls) if (o !== c && !o.g.held && o.g.from === c.g.from && nearer(o, c)) return true;
  return false;
};
const stopped = (c: Call, by: readonly Call[]): boolean => {
  for (const o of by)
    if (!(o.m.by === c.m && inWay(o.m, o.g, c.m) && !inWay(c.m, c.g, o.m)) && crosses(c.m, c.g, o.m, o.g)) return true;
  return false;
};
const learn = (w: Call, o: Call, back: Map<string, number>): void => {
  const deep = intrudes(w.m, w.g, o.m, o.g);
  if (!deep) return;
  back.set(w.g.from, Math.min(BACK, (back.get(w.g.from) ?? 0) + deep));
  if (w.off - deep > (w.m.v * w.m.v) / 5 + 0.5) {
    w.g.a -= deep;
    w.off -= deep;
    w.g.trace = null;
  }
};
export const settle = (all: Mover[], now: number, may: May, back: Map<string, number>): void => {
  used = fresh.length = 0;
  inside.clear();
  asking.clear();
  for (const m of all) {
    while (m.gates.length && m.s + m.rear > m.gates[0].b) m.gates.shift();
    for (const g of m.gates) {
      const off = g.a - m.s - m.front;
      if (m.s + m.front > g.edge) g.held = true;
      else if (
        g.held &&
        ((m.wait > 2 && now - g.given > 3) || (!g.late && off > (m.v * m.v) / 4 + 1 && m.v > 1 && !may.green(m, g)))
      ) {
        g.held = false;
        g.asked = now;
      }
      if (g.held) {
        inside.put(call(m, g, off));
        continue;
      }
      if (off < 10 + m.v * 2.6) {
        const c = call(m, g, off);
        asking.put(c);
        if (!g.asked) {
          g.asked = g.first = now;
          g.bonus = (g.light < 0 ? g.bonus : 0) + (bend(m, g) > 0.5 ? (g.light < 0 ? LEFT : YIELD) : 0);
          g.right = bend(m, g) < -0.5;
          fresh.push(c);
        }
      }
      break;
    }
  }
  for (const c of fresh) for (const o of inside.of(c.g.knot)) learn(c, o, back);
  const order = (p: Call, q: Call): number =>
    Number(q.open) - Number(p.open) || since(p, now) - since(q, now) || p.g.asked - q.g.asked;
  for (const knot of asking.knots) {
    claims.length = 0;
    for (const c of asking.of(knot)) c.open = opens(c, now, may);
    const calls = asking.sort(knot, order);
    for (const c of calls) {
      if (behind(c, calls)) continue;
      if (
        !(c.open || (c.g.right && c.m.wait > 1 && c.off < LINE)) ||
        !may.clear(c.m, c.g) ||
        !(c.g.merge || may.room(c.m, c.g))
      )
        continue;
      if (stopped(c, inside.of(knot)) || stopped(c, claims)) {
        if (c.open) claims.push(c);
        continue;
      }
      c.g.held = true;
      c.g.given = now;
      c.g.late = !may.green(c.m, c.g);
      inside.put(c);
      for (const o of calls) if (!o.g.held) learn(o, c, back);
    }
  }
};
