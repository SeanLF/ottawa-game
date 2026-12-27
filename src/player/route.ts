import TinyQueue from "tinyqueue";

export interface Spot {
  x: number;
  y: number /** Which way it looks: turning round costs it. */;
  face?: number | null;
}
interface Edge {
  a: number;
  b: number;
  at: number[];
  long: number;
  cost: number;
  into: [number, number];
  out: [number, number];
}
interface Hold {
  edge: number;
  at: Spot;
  far: number;
  from: number;
}
interface Step {
  state: number;
  sum: number;
  guess: number;
}
export interface Net {
  edges: Edge[];
  meets: number[][];
  near: Map<string, number[]> /** Lanes: each is only driven from its first point to its last. */;
  lanes?: boolean;
}
const GRID = 64,
  STREET = 3,
  PATH = 2,
  TURN = 100,
  JOIN = 140,
  OFF = 6,
  ROUND = 9,
  EVERY = 2;
const wayOf = (ax: number, ay: number, bx: number, by: number): [number, number] => {
  const l = Math.hypot(bx - ax, by - ay) || 1;
  return [(bx - ax) / l, (by - ay) / l];
};
const cell = (x: number, y: number) => `${Math.floor(x / GRID)},${Math.floor(y / GRID)}`;
export const empty = (): Net => ({ edges: [], meets: [], near: new Map() });
export const net = (walks: readonly number[][], into = empty()): Net => {
  const { edges, meets, near } = into;
  for (const [kind, a, b, , ...at] of walks) {
    const n = at.length,
      me = edges.length,
      cells = new Set<string>();
    let long = 0;
    for (let k = 2; k < n; k += 2) {
      const l = Math.hypot(at[k] - at[k - 2], at[k + 1] - at[k - 1]),
        parts = Math.ceil(l / (GRID / 2)) || 1;
      long += l;
      for (let p = 0; p <= parts; p += 1)
        cells.add(
          cell(at[k - 2] + ((at[k] - at[k - 2]) * p) / parts, at[k - 1] + ((at[k + 1] - at[k - 1]) * p) / parts),
        );
    }
    edges.push({
      a,
      b,
      at,
      long,
      cost: long * (kind === STREET || kind === 1 ? 1 : PATH),
      into: wayOf(at[0], at[1], at[2], at[3]),
      out: wayOf(at[n - 4], at[n - 3], at[n - 2], at[n - 1]),
    });
    (meets[a] ??= []).push(me * 2);
    if (!into.lanes) (meets[b] ??= []).push(me * 2 + 1);
    for (const c of cells) {
      const had = near.get(c);
      if (had) had.push(me);
      else near.set(c, [me]);
    }
  }
  return into;
};
const holds = ({ edges, near }: Net, p: Spot, most: number): Hold[] => {
  const found = new Set<number>(),
    out: Hold[] = [],
    r = Math.ceil(most / GRID),
    i = Math.floor(p.x / GRID),
    j = Math.floor(p.y / GRID);
  for (let x = i - r; x <= i + r; x += 1)
    for (let y = j - r; y <= j + r; y += 1) for (const e of near.get(`${x},${y}`) ?? []) found.add(e);
  for (const edge of found) {
    const { at } = edges[edge];
    let s = 0,
      best: Hold | null = null;
    for (let k = 2; k < at.length; k += 2) {
      const dx = at[k] - at[k - 2],
        dy = at[k + 1] - at[k - 1],
        l = Math.hypot(dx, dy) || 1e-6,
        t = Math.max(0, Math.min(1, ((p.x - at[k - 2]) * dx + (p.y - at[k - 1]) * dy) / l / l)),
        x = at[k - 2] + dx * t,
        y = at[k - 1] + dy * t,
        far = Math.hypot(p.x - x, p.y - y);
      if (!best || far < best.far) best = { edge, at: { x, y }, far, from: s + l * t };
      s += l;
    }
    if (best && best.far <= most) out.push(best);
  }
  return out.sort((a, b) => a.far - b.far).slice(0, 24);
};
const part = ({ at, long }: Edge, from: number, to: number): number[] => {
  const flip = from > to,
    lo = Math.min(from, to),
    hi = Math.max(from, to),
    out: number[] = [];
  let s = 0;
  for (let k = 0; k < at.length; k += 2) {
    const l = k ? Math.hypot(at[k] - at[k - 2], at[k + 1] - at[k - 1]) : 0;
    for (const cut of [lo, hi])
      if (k && cut > s && cut < s + l)
        out.push(
          at[k - 2] + ((at[k] - at[k - 2]) * (cut - s)) / l,
          at[k - 1] + ((at[k + 1] - at[k - 1]) * (cut - s)) / l,
        );
    s += l;
    if ((s >= lo && s <= hi) || (hi >= long && k === at.length - 2)) out.push(at[k], at[k + 1]);
  }
  if (!flip) return out;
  const back: number[] = [];
  for (let k = out.length - 2; k >= 0; k -= 2) back.push(out[k], out[k + 1]);
  return back;
};
/** The way through the streets from one place to another, as x, y, x, y, or null when no path comes near one of them. */
export const route = (
  streets: Net,
  from: Spot,
  to: Spot,
  may: (at: readonly number[]) => boolean = () => true,
  reach: (a: Spot, b: Spot) => boolean = () => true,
): number[] | null => {
  const { edges, meets, lanes } = streets,
    good = new Map<number, boolean>(),
    open = (e: number) => {
      let g = good.get(e);
      if (g === undefined) good.set(e, (g = may(edges[e].at)));
      return g;
    };
  const join = (p: Spot) => {
    const all = holds(streets, p, JOIN).filter((h) => open(h.edge)),
      seen = all.filter((h) => reach(p, h.at));
    return seen.length ? seen : all.slice(0, 3);
  };
  const starts = join(from),
    ends = join(to);
  if (!starts.length || !ends.length) return null;
  const { face } = from,
    about = (h: Hold): number =>
      face == null ? 0 : (1 - (Math.cos(face) * edges[h.edge].into[0] + Math.sin(face) * edges[h.edge].into[1])) * TURN;
  const best = new Map<number, number>(),
    came = new Map<number, number>(),
    first = new Map<number, Hold>(),
    last = new Map<number, Hold[]>(),
    line = new TinyQueue<Step>([], (a, b) => a.guess - b.guess);
  for (const h of ends) last.set(h.edge, [...(last.get(h.edge) ?? []), h]);
  const tip = (s: number): [number, number] => {
    const { at } = edges[s >> 1];
    return s & 1 ? [at[0], at[1]] : [at[at.length - 2], at[at.length - 1]];
  };
  const push = (state: number, sum: number, was: number | null) => {
    if (sum >= (best.get(state) ?? Infinity)) return;
    best.set(state, sum);
    if (was === null) came.delete(state);
    else came.set(state, was);
    const [x, y] = tip(state);
    line.push({ state, sum, guess: sum + Math.hypot(x - to.x, y - to.y) });
  };
  let done: { sum: number; state: number | null; start: Hold; end: Hold } | null = null;
  const finish = (sum: number, state: number | null, start: Hold, end: Hold) => {
    if (!done || sum < done.sum) done = { sum, state, start, end };
  };
  for (const h of starts) {
    const { cost, long } = edges[h.edge],
      k = cost / long;
    for (const e of last.get(h.edge) ?? [])
      if (!lanes || e.from >= h.from)
        finish((h.far + e.far) * OFF + Math.abs(e.from - h.from) * k + (lanes ? about(h) : 0), null, h, e);
    for (const [state, left] of [
      [h.edge * 2, long - h.from],
      [h.edge * 2 + 1, h.from],
    ].slice(0, lanes ? 1 : 2)) {
      const sum = h.far * OFF + left * k + (lanes ? about(h) : 0);
      if (sum < (best.get(state) ?? Infinity)) {
        first.set(state, h);
        push(state, sum, null);
      }
    }
  }
  for (let now = line.pop(); now; now = line.pop()) {
    if (done && now.guess >= (done as { sum: number }).sum) break;
    if (now.sum > (best.get(now.state) ?? Infinity)) continue;
    const e = edges[now.state >> 1],
      back = now.state & 1,
      node = back ? e.a : e.b,
      [ux, uy] = back ? [-e.into[0], -e.into[1]] : e.out;
    for (const next of meets[node] ?? []) {
      const id = next >> 1,
        f = edges[id],
        turned = next & 1;
      if (id === now.state >> 1 || !open(id)) continue;
      const [vx, vy] = turned ? [-f.out[0], -f.out[1]] : f.into,
        turn = (1 - (ux * vx + uy * vy)) * TURN,
        k = f.cost / f.long;
      for (const h of last.get(id) ?? [])
        finish(now.sum + turn + (turned ? f.long - h.from : h.from) * k + h.far * OFF, now.state, starts[0], h);
      push(next, now.sum + turn + f.cost, now.state);
    }
  }
  if (!done) return null;
  const { state, start, end } = done as { state: number | null; start: Hold; end: Hold },
    chain: number[] = [];
  for (let s: number | undefined = state ?? undefined; s !== undefined; s = came.get(s)) chain.unshift(s);
  const out = [from.x, from.y],
    add = (xy: number[]) => {
      for (let k = 0; k < xy.length; k += 2)
        if (Math.hypot(xy[k] - out[out.length - 2], xy[k + 1] - out[out.length - 1]) > 0.05) out.push(xy[k], xy[k + 1]);
    };
  if (!chain.length) add(part(edges[end.edge], start.from, end.from));
  chain.forEach((s, k) => {
    const e = edges[s >> 1],
      begin = k ? null : (first.get(s) as Hold);
    add(part(e, begin ? begin.from : s & 1 ? e.long : 0, s & 1 ? 0 : e.long));
  });
  if (chain.length) {
    const e = edges[end.edge],
      [x, y] = tip(chain[chain.length - 1]);
    add(part(e, lanes || Math.hypot(e.at[0] - x, e.at[1] - y) < 0.2 ? 0 : e.long, end.from));
  }
  add([to.x, to.y]);
  return out;
};
/** The same way with round corners and a point every two metres. Corners are cut on the inside only, so the line never leaves the street further than the corner itself. */
export const smoothed = (way: readonly number[], round = ROUND, every = EVERY): Spot[] => {
  const p: Spot[] = [],
    fine: Spot[] = [],
    out: Spot[] = [];
  for (let k = 0; k < way.length; k += 2) p.push({ x: way[k], y: way[k + 1] });
  p.forEach((q, k) => {
    const a = p[k - 1],
      b = p[k + 1];
    if (!a || !b) {
      fine.push(q);
      return;
    }
    const la = Math.hypot(a.x - q.x, a.y - q.y),
      lb = Math.hypot(b.x - q.x, b.y - q.y),
      r = Math.min(round, la / 2, lb / 2),
      s = { x: q.x + ((a.x - q.x) * r) / (la || 1), y: q.y + ((a.y - q.y) * r) / (la || 1) },
      e = { x: q.x + ((b.x - q.x) * r) / (lb || 1), y: q.y + ((b.y - q.y) * r) / (lb || 1) };
    for (let t = 0; t <= 1; t += 0.25)
      fine.push({
        x: s.x * (1 - t) ** 2 + 2 * q.x * t * (1 - t) + e.x * t * t,
        y: s.y * (1 - t) ** 2 + 2 * q.y * t * (1 - t) + e.y * t * t,
      });
  });
  let left = 0;
  for (let k = 1; k < fine.length; k += 1) {
    const a = fine[k - 1],
      b = fine[k],
      l = Math.hypot(b.x - a.x, b.y - a.y);
    for (; left <= l && l > 0; left += every)
      out.push({ x: a.x + ((b.x - a.x) * left) / l, y: a.y + ((b.y - a.y) * left) / l });
    left -= l;
  }
  const end = fine[fine.length - 1],
    close = out[out.length - 1];
  if (out.length > 1 && close && Math.hypot(end.x - close.x, end.y - close.y) < every / 2) out.pop();
  out.push(end);
  return out;
};
