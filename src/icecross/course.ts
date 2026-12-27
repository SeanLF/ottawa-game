import raw from "./course.json" with { type: "json" };

type Point = readonly [x: number, y: number];
type Knots = readonly (readonly number[])[];
export interface Plan {
  /** Corners as x, y and the radius of the bend there. */ line: Knots;
  /** Everything below begins with metres from the back of the start. The height of the ice, half its width, how much it brakes. */ high: Knots;
  wide: Knots;
  rough: Knots;
  /** Where it is highest, how long it is, how high. */ bumps: Knots;
  /** How far the ice climbs at the outside of a bend that is as sharp as `bend`, in 1/m. */ bank: {
    high: number;
    bend: number;
    eases: number;
  };
  gate: number;
  finish: number;
  stairs: { long: number; half: number; foot: number };
  /** Ways out through the boards: from, to, and 1 for the left, -1 for the right. */ open: Knots;
  /** Where the way crosses the first gates of the locks, how far it is to the next, and into how many bays the trestles part that. */ locks: {
    first: number;
    each: number;
    bays: number;
  };
  board: number;
}
/** A spot on the way: where it is, the way down in radians, how sharp it bends to the left in 1/m, and half the width of the ice. */
interface Spot {
  x: number;
  y: number;
  way: number;
  bend: number;
  half: number;
}
export interface Course {
  plan: Plan;
  long: number;
  at: (s: number) => Spot /** The height of the ice, `d` metres to the left of the middle. */;
  top: (
    s: number,
    d: number,
  ) => number /** How much it falls or climbs down the way and to the left, in metres a metre. */;
  slopes: (s: number, d: number) => { along: number; aside: number };
  rough: (s: number) => number;
  spot: (
    s: number,
    d: number,
  ) => Point /** The place on the way that is nearest, when it is not further from the middle than `most`. */;
  near: (x: number, y: number, most?: number) => { s: number; d: number } | null;
}
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t,
  part = (v: number): number => Math.min(1, Math.max(0, v)),
  smooth = (v: number): number => {
    const t = part(v);
    return t * t * (3 - 2 * t);
  };
const between = (k: Knots, s: number): number => {
  const n = k.findIndex((q) => q[0] > s);
  return n < 0
    ? k[k.length - 1][1]
    : n === 0
      ? k[0][1]
      : lerp(k[n - 1][1], k[n][1], smooth((s - k[n - 1][0]) / (k[n][0] - k[n - 1][0])));
};
/** A curve through all heights that never swings over them: Fritsch and Carlson's monotone cubic. */
export const flowing = (k: Knots): ((s: number) => number) => {
  const n = k.length,
    step = k.slice(1).map((q, i) => (q[1] - k[i][1]) / (q[0] - k[i][0])),
    lean = k.map((_, i) => {
      if (!i || i === n - 1) return step[i ? n - 2 : 0];
      const a = step[i - 1],
        b = step[i];
      if (a * b <= 0) return 0;
      const p = k[i][0] - k[i - 1][0],
        q = k[i + 1][0] - k[i][0],
        u = 2 * q + p,
        v = q + 2 * p;
      return (u + v) / (u / a + v / b);
    });
  return (s) => {
    if (s <= k[0][0]) return k[0][1];
    if (s >= k[n - 1][0]) return k[n - 1][1];
    let i = 1;
    while (k[i][0] < s) i += 1;
    const w = k[i][0] - k[i - 1][0],
      t = (s - k[i - 1][0]) / w,
      r = 1 - t;
    return (
      k[i - 1][1] * (1 + 2 * t) * r * r + k[i][1] * t * t * (3 - 2 * t) + w * t * r * (lean[i - 1] * r - lean[i] * t)
    );
  };
};
/** The way with its round corners, one spot for every metre. */
const walked = (line: Knots): { x: number; y: number; way: number }[] => {
  const pieces: { from: Point; way: number; long: number; bend: number }[] = [];
  let [x, y] = line[0],
    head = Math.atan2(line[1][1] - y, line[1][0] - x);
  for (let k = 1; k < line.length; k += 1) {
    const [qx, qy, r] = line[k],
      way = head,
      next = line[k + 1],
      out = next ? Math.atan2(next[1] - qy, next[0] - qx) : way,
      turn = Math.atan2(Math.sin(out - way), Math.cos(out - way)),
      cut = r * Math.tan(Math.abs(turn) / 2),
      long = Math.hypot(qx - x, qy - y) - cut;
    if (long > 0) pieces.push({ from: [x, y], way, long, bend: 0 });
    x = qx - Math.cos(way) * cut;
    y = qy - Math.sin(way) * cut;
    if (!next) break;
    pieces.push({ from: [x, y], way, long: r * Math.abs(turn), bend: Math.sign(turn) / r });
    head = way + turn;
    x = qx + Math.cos(head) * cut;
    y = qy + Math.sin(head) * cut;
  }
  const out: { x: number; y: number; way: number }[] = [],
    long = pieces.reduce((n, p) => n + p.long, 0);
  for (let s = 0, k = 0, past = 0; s <= Math.floor(long); s += 1) {
    while (k < pieces.length - 1 && s - past > pieces[k].long) {
      past += pieces[k].long;
      k += 1;
    }
    const { from, way, bend } = pieces[k],
      t = s - past,
      turned = way + bend * t;
    out.push(
      bend
        ? {
            x: from[0] + (Math.sin(turned) - Math.sin(way)) / bend,
            y: from[1] - (Math.cos(turned) - Math.cos(way)) / bend,
            way: turned,
          }
        : { x: from[0] + Math.cos(way) * t, y: from[1] + Math.sin(way) * t, way },
    );
  }
  return out;
};
const course = (plan: Plan): Course => {
  const way = walked(plan.line),
    last = way.length - 1,
    high = flowing(plan.high),
    { eases } = plan.bank;
  const raws = way.map((p, k) => {
      const a = way[Math.max(0, k - 1)],
        b = way[Math.min(last, k + 1)];
      return (b.way - a.way) / (k && k < last ? 2 : 1);
    }),
    bends = raws.map((_, k) => {
      let sum = 0;
      for (let n = -eases; n <= eases; n += 1) sum += raws[Math.min(last, Math.max(0, k + n))];
      return sum / (2 * eases + 1);
    });
  const at = (s: number): Spot => {
    const k = Math.min(last - 1, Math.max(0, Math.floor(s))),
      t = s - k,
      u = part(t),
      a = way[k],
      b = way[k + 1],
      over = t - u;
    return {
      x: lerp(a.x, b.x, u) + Math.cos(b.way) * over,
      y: lerp(a.y, b.y, u) + Math.sin(b.way) * over,
      way: lerp(a.way, b.way, u),
      bend: lerp(bends[k], bends[k + 1], u),
      half: between(plan.wide, s),
    };
  };
  const bump = (s: number): number =>
    plan.bumps.reduce((z, [mid, long, tall]) => {
      const u = (Math.abs(s - mid) / long) * 2;
      return u < 1 ? z + tall * (0.5 + 0.5 * Math.cos(Math.PI * u)) : z;
    }, 0);
  const top = (s: number, d: number): number => {
    if (s < 0) return lerp(plan.high[0][1], plan.stairs.foot, part(-s / plan.stairs.long));
    const { bend, half } = at(s),
      out = part((half - Math.sign(bend) * d) / (2 * half));
    return high(s) + bump(s) + plan.bank.high * part(Math.abs(bend) / plan.bank.bend) * out * out;
  };
  const spot = (s: number, d: number): Point => {
    const p = at(s);
    return [p.x - Math.sin(p.way) * d, p.y + Math.cos(p.way) * d];
  };
  const box = way.reduce(
    ([a, b, c, d], { x, y }) => [Math.min(a, x), Math.min(b, y), Math.max(c, x), Math.max(d, y)],
    [Infinity, Infinity, -Infinity, -Infinity],
  );
  const near = (x: number, y: number, most = 1): { s: number; d: number } | null => {
    const wide = Math.max(...plan.wide.map((q) => q[1])) + most;
    if (x < box[0] - wide || y < box[1] - wide || x > box[2] + wide || y > box[3] + wide) return null;
    let best = Infinity,
      k = 0;
    way.forEach((p, n) => {
      const far = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (far < best) {
        best = far;
        k = n;
      }
    });
    if (best > (wide + plan.stairs.long) ** 2) return null;
    let s = k;
    for (let n = 0; n < 3; n += 1) {
      const p = at(s),
        dx = x - p.x,
        dy = y - p.y,
        d = dy * Math.cos(p.way) - dx * Math.sin(p.way);
      s = Math.min(
        last,
        Math.max(-plan.stairs.long, s + (dx * Math.cos(p.way) + dy * Math.sin(p.way)) / Math.max(0.3, 1 - p.bend * d)),
      );
    }
    const p = at(s),
      d = (y - p.y) * Math.cos(p.way) - (x - p.x) * Math.sin(p.way),
      ahead = (x - p.x) * Math.cos(p.way) + (y - p.y) * Math.sin(p.way);
    return Math.abs(d) <= (s < 0 ? plan.stairs.half : p.half) + most && Math.abs(ahead) < 0.5 ? { s, d } : null;
  };
  const E = 0.2;
  return {
    plan,
    long: last,
    at,
    top,
    spot,
    near,
    rough: (s) => plan.rough.reduce((r, [from, much]) => (s >= from ? much : r), 0),
    slopes: (s, d) => ({
      along: (top(s + E, d) - top(s - E, d)) / (2 * E),
      aside: (top(s, d + E) - top(s, d - E)) / (2 * E),
    }),
  };
};
export const track = course(raw as Plan);
