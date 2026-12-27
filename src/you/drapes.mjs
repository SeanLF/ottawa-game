import { MeshoptSimplifier } from "meshoptimizer";
import { Vector2, Vector3 } from "three";
import { gown } from "../people/period.ts";
import { band, caster } from "../people/tailor.ts";
import frame from "./frame.json" with { type: "json" };
import { bone, clipped, joined, onArm, shirt, weigher } from "./sewn.mjs";

/** Kurta, kameez, sari and turban, cut and wound here on bodies of the library, in centimetres. What `paints` says of a spot of the picture is how light the cloth is there; `bake-sewn.mjs` weaves it. */
const TURN = Math.PI * 2,
  HALF = Math.PI / 2,
  v3 = (x, y, z) => new Vector3(x, y, z),
  lerp = (a, b, t) => a + (b - a) * t,
  held = (v, a, b) => Math.min(b, Math.max(a, v)),
  smooth = (a, b, v) => {
    const t = held((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  bump = (v, at, wide) => Math.exp(-(((v - at) / wide) ** 2)),
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const at = (name) => frame.bones.indexOf(name),
  PELVIS = [at("pelvis"), at("thigh_l"), at("thigh_r")],
  SHINS = [at("calf_l"), at("calf_r")],
  padded = (s) => {
    const four = [...s, [0, 0], [0, 0], [0, 0], [0, 0]].slice(0, 4);
    return { j: four.map(([b]) => b), w: four.map(([, w]) => w) };
  };
/** Rows of spots `{ v, uv }` as one sheet; `weigh` gives their bones. The light comes from the sheet itself. */
export const sheeted = (rows, weigh, { closed = false, out = true } = {}) => {
  const wide = rows[0].length,
    all = rows.flat(),
    m = { v: all.map((s) => s.v), uv: all.map((s) => s.uv), n: [], j: [], w: [], t: [] },
    sum = all.map(() => v3(0, 0, 0)),
    key = (y, x) => y * wide + x;
  for (let y = 0; y + 1 < rows.length; y += 1)
    for (let x = 0; x + 1 < wide; x += 1) {
      const [a, b, c, d] = [key(y, x), key(y, x + 1), key(y + 1, x), key(y + 1, x + 1)];
      m.t.push(
        ...(out
          ? [
              [a, b, d],
              [a, d, c],
            ]
          : [
              [a, d, b],
              [a, c, d],
            ]),
      );
    }
  const P = m.v.map((v) => v3(...v));
  for (const [a, b, c] of m.t) {
    const n = P[b].clone().sub(P[a]).cross(P[c].clone().sub(P[a]));
    for (const k of [a, b, c]) sum[k].add(n);
  }
  if (closed)
    for (let y = 0; y < rows.length; y += 1) {
      const a = key(y, 0),
        b = key(y, wide - 1);
      sum[a].add(sum[b]);
      sum[b].copy(sum[a]);
    }
  m.n = sum.map((n) => n.normalize().toArray());
  for (const p of P) {
    const s = padded(weigh(p));
    m.j.push(s.j);
    m.w.push(s.w);
  }
  return m;
};
/** The other side of cloth that one sees from within, a little behind it. */
const lined = (m, deep = 0.25) =>
  joined(m, {
    ...m,
    v: m.v.map((v, k) => v.map((x, d) => x - m.n[k][d] * deep)),
    n: m.n.map((n) => n.map((x) => -x)),
    t: m.t.map(([a, b, c]) => [a, c, b]),
  });
await MeshoptSimplifier.ready;
/** The same cloth in fewer triangles: no more than `goal`, as long as nobody sees it. */
export const thinned = (m, goal, error = 0.006) => {
  const n = m.v.length,
    looks = new Float32Array(n * 5);
  m.n.forEach((v, k) => looks.set([...v, ...m.uv[k]], k * 5));
  const [index] = MeshoptSimplifier.simplifyWithAttributes(
      new Uint32Array(m.t.flat()),
      new Float32Array(m.v.flat()),
      3,
      looks,
      5,
      [0.5, 0.5, 0.5, 1, 1],
      null,
      goal * 3,
      error,
      [],
    ),
    own = new Map(),
    out = { v: [], n: [], uv: [], j: [], w: [], t: [] };
  const take = (k) => {
    if (!own.has(k)) {
      own.set(k, out.v.length);
      for (const q of ["v", "n", "uv", "j", "w"]) out[q].push(m[q][k]);
    }
    return own.get(k);
  };
  for (let k = 0; k < index.length; k += 3) out.t.push([take(index[k]), take(index[k + 1]), take(index[k + 2])]);
  return out;
};
/** The three bones that matter most to a spot: the game counts no more. */
const three = (shares) => {
  const sum = new Map();
  for (const [b, s] of shares) sum.set(b, (sum.get(b) ?? 0) + s);
  const top = [...sum].sort((x, y) => y[1] - x[1]).slice(0, 3),
    all = top.reduce((n, [, s]) => n + s, 0);
  return top.map(([b, s]) => [b, s / all]);
};
/** Below the hips it goes with the thighs, nearly as far as the trousers under it do, or knees would come through it on a bench or a bicycle. */
const hung = (weigh, hip) => (p) => {
  const s = 0.96 * smooth(hip + 3, hip - 14, p.y),
    side = 1 / (1 + Math.exp(-p.x / 3.2));
  return s <= 0
    ? weigh(p)
    : three([...weigh(p).map(([b, w]) => [b, w * (1 - s)]), [PELVIS[1], s * side], [PELVIS[2], s * (1 - side)]]);
};
/** Where the hands begin that come with a body. */
const wrist = (hers, arms) => {
  const down = [1, -1].map((s) => onArm(hers, s));
  return Math.min(...arms.v.map((v) => down[v[0] < 0 ? 1 : 0](v)));
};

/** Where cloth lies on the picture of a body: front and back in the middle, a sleeve on each side, both of its halves on the same place, and beside the shoes and hands of that body. His sleeves hang, hers lie. */
const HIS = { front: [0.465, 0.895], back: [0.455, 0.01], sleeve: { x: [0.02, 0.29], y: [0.45, 0.705] } },
  HERS = { front: [0.565, 0.985], back: [0.435, 0.015], sleeve: { x: [0.27, 0.03], y: [0.4, 0.59], lies: true } },
  WIDE = 0.15;
const printed = (at1, high, low, long) => (part, p, s) => {
  if (s) {
    const { x, y, lies } = at1.sleeve,
      round = held(Math.abs(s.a) / Math.PI, 0, 1),
      down = held(s.d / long, 0, 1),
      u = lerp(...x, lies ? down : round);
    return [part === "left" ? u : 1 - u, lerp(...y, lies ? round : down)];
  }
  const a = part === "front" ? Math.atan2(p.x, p.z + 1) : wrap(Math.atan2(p.x, p.z + 1) - Math.PI);
  return [0.5 + held(a / HALF, -1.1, 1.1) * WIDE, lerp(...at1[part], held((high - p.y) / (high - low), 0, 1))];
};
/** Which spot of the cloth a place on that picture is: `{ part, a, y }` or `{ part, a, d }`, or null beside it. */
const unprinted = (at1, high, low, long) => (u, v) => {
  if (Math.abs(u - 0.5) < (v > 0.84 ? 0.158 : 0.172)) {
    const part = v > at1.front[0] - 0.01 ? "front" : "back",
      t = (v - at1[part][0]) / (at1[part][1] - at1[part][0]);
    return t < -0.02 || t > 1.01 ? null : { part, a: ((u - 0.5) / WIDE) * HALF, y: lerp(high, low, t) };
  }
  const {
      x: [x0, x1],
      y: [y0, y1],
      lies,
    } = at1.sleeve,
    p = (Math.min(u, 1 - u) - x0) / (x1 - x0),
    q = (v - y0) / (y1 - y0),
    [x, d] = lies ? [q, p] : [p, q];
  return x < -0.07 || x > 1.06 || d < -0.03 || d > 1.03 ? null : { part: "sleeve", a: x * Math.PI, d: d * long };
};
/** A collar that stands, open in front. */
const stands = (cut, { tall, gap, off }, weigh) => {
  const N = 40,
    row = (up, more) =>
      Array.from({ length: N + 1 }, (_, k) => {
        const a = lerp(gap, TURN - gap, k / N),
          y = cut.edge(a) + up,
          r = cut.radius(cut.edge(a), a) + more;
        return {
          v: [Math.sin(a) * r, y, Math.cos(a) * r + cut.middle(y)],
          uv: [0.5 + (0.13 * wrap(a)) / Math.PI, 0.463 + 0.004 * up],
        };
      });
  return sheeted(
    [
      row(-1.2, off * 0.2),
      row(0, off),
      row(tall * 0.6, off - 0.25),
      row(tall, off - 0.5),
      row(tall, off - 0.9),
      row(0, off - 0.6),
    ],
    weigh,
    { out: true },
  );
};
/** Slits at both sides, from `top` down. */
const slit = (middle, low, top, wide) => (v) => {
  if (v[1] > top) return 1;
  const z = v[2] - middle(v[1]);
  return Math.abs(z + 1.5) - wide * ((top - v[1]) / (top - low)) ** 0.8;
};

/** A long shirt that hangs straight, with slits at the sides, a standing collar for him and a round neck for her, over loose trousers. */
const tunic = ({
  hers,
  places,
  body,
  trousers,
  arms,
  low,
  slits,
  neck,
  collar,
  sleeve,
  ease,
  cuff,
  swing,
  placket,
}) => {
  const hip = bone(hers, "thigh_l").y,
    under = joined(body.top, body.neck, trousers),
    limbs = joined(body.top, body.arms),
    weigh = weigher(joined(body.top, body.neck, body.arms)),
    HIGH = neck[2] + 3,
    long = 50,
    print = printed(places, HIGH, low, long);
  const cut = shirt({
    hers,
    under,
    arms: limbs,
    low,
    falls: hip + 12,
    arm: sleeve,
    ease,
    cuff,
    neck,
    print,
    cell: [1.8, 1.8, 1.8],
    flare: (y, a, r) => r + smooth(hip + 6, low, y) * (swing + 0.5 * Math.cos(a * 7 + 1)),
    weigh: hung(weigh, hip),
  });
  const open = clipped(cut.shape, slit(cut.middle, low, slits, 2.6)),
    pieces = [lined(thinned(open, 1900))];
  if (collar) pieces.push(stands(cut, collar, weigh));
  const spot = unprinted(places, HIGH, low, long);
  return {
    cut,
    /** Without its inner side. */ outer: open,
    shape: joined(...pieces),
    arms,
    paints: (u, v) => {
      const s = spot(u, v);
      if (!s) return null;
      if (s.part === "sleeve")
        return {
          tone:
            (1 - 0.05 * bump(s.d, 25, 3) * (0.5 + 0.5 * Math.sin(s.d * 1.9 + s.a * 2.2))) *
            (1 - 0.16 * bump(s.d, sleeve - 2.4, 0.22) - 0.1 * smooth(sleeve - 0.5, sleeve + 0.5, s.d)) *
            (1 - 0.12 * smooth(9, 0, s.d) * smooth(1.4, 3.1, s.a)),
        };
      const side = Math.abs(s.a) / HALF,
        falls = smooth(108, low, s.y),
        front = s.part === "front";
      let tone =
        1 +
        falls * (0.05 * Math.sin(s.a * 6.3 + 0.7 + s.y * 0.02) + 0.035 * Math.sin(s.a * 11 - s.y * 0.03)) -
        0.12 * smooth(0.75, 1.05, side) -
        0.05 * bump(s.y, front ? 122 : 126, 9) * Math.sin(s.y * 0.55 + side * 5) * side;
      tone *= 1 - 0.2 * bump(s.y, low + 2.6, 0.22) - 0.08 * smooth(low + 0.8, low, s.y);
      if (s.y < slits) tone *= 1 - 0.14 * bump(side, 0.93, 0.02);
      if (front && placket) {
        const x = s.a * 12,
          deep = s.y > placket.low && s.y < neck[0] + 6;
        if (deep) tone *= 1 - 0.3 * bump(x, placket.half, 0.16) - 0.22 * bump(x, -placket.half, 0.12) + 0.03;
        if (Math.abs(x) < placket.half + 0.1)
          tone *= 1 - 0.3 * bump(s.y, placket.low, 0.2) - 0.15 * bump(s.y, placket.low + 1.4, 0.15);
        for (const y of placket.buttons)
          if (Math.hypot(x, s.y - y) < 0.75) tone *= Math.hypot(x + 0.15, s.y - y - 0.15) < 0.5 ? 1.25 : 0.62;
      }
      if (front && !collar) tone *= 1 - 0.18 * bump(cut.edge(s.a) - s.y, 1.6, 0.2);
      return { tone, line: front && !collar ? bump(cut.edge(s.a) - s.y, 0.8, 0.7) : 0 };
    },
  };
};
/** His kurta to the knee, and wide trousers of the same body. */
export const kurta = (body, robe) => {
  const end = wrist(false, robe.arms),
    arms = robe.arms,
    one = tunic({
      hers: false,
      places: HIS,
      body,
      trousers: robe.trousers,
      arms,
      low: 54,
      slits: 80,
      neck: [149.2, 154, 154.8, 1.4],
      collar: { tall: 2.8, gap: 0.14, off: 0.7 },
      sleeve: end + 3,
      ease: (y) => lerp(1.8, 1.3, smooth(100, 140, y)) - 0.7 * smooth(148, 152, y),
      cuff: 1.5,
      swing: 3.4,
      placket: { low: 122, half: 1.5, buttons: [144, 138.5, 133, 127.5] },
    });
  return { paints: one.paints, shapes: { top: one.shape, arms, trousers: robe.trousers, legs: robe.legs } };
};

/** Cloth laid over what somebody wears already: the part of `m` where `field` is above zero, `off` centimetres above it. */
const laid = (m, field, off, uv) => {
  const part = clipped(m, field);
  return {
    ...part,
    v: part.v.map((v, k) => {
      const by = off(v);
      return v.map((x, d) => x + part.n[k][d] * by);
    }),
    uv: part.v.map((v) => uv(v)),
  };
};
/** How far a spot is from a line through some points, and how far along it. */
const along = (points) => (x, y) => {
  let best = [Infinity, 0],
    done = 0;
  for (let k = 0; k + 1 < points.length; k += 1) {
    const [a, b] = [points[k], points[k + 1]],
      [dx, dy] = [b[0] - a[0], b[1] - a[1]],
      long = Math.hypot(dx, dy),
      t = held(((x - a[0]) * dx + (y - a[1]) * dy) / long / long, 0, 1),
      px = x - a[0] - dx * t,
      py = y - a[1] - dy * t,
      far = Math.hypot(px, py);
    if (far < Math.abs(best[0])) best = [far * Math.sign(px * dy - py * dx || 1), done + t * long];
    done += long;
  }
  return best;
};
/** Trousers made wide: every spot goes out from the middle of its leg. */
const loose = (m, hers, by) => {
  const legs = [1, -1].map((s) => ["thigh", "calf", "foot"].map((n) => bone(hers, `${n}_${s > 0 ? "l" : "r"}`)));
  return {
    ...m,
    v: m.v.map(([x, y, z]) => {
      const [a, b, c] = legs[x < 0 ? 1 : 0],
        [p, q] = y > b.y ? [a, b] : [b, c],
        t = held((p.y - y) / (p.y - q.y), 0, 1),
        mx = lerp(p.x, q.x, t),
        mz = lerp(p.z, q.z, t),
        r = Math.hypot(x - mx, z - mz) || 1,
        out = x + ((x - mx) / r) * by(y);
      return [x > 0 ? Math.max(0.3, out) : Math.min(-0.3, out), y, z + ((z - mz) / r) * by(y)];
    }),
  };
};
/** Her kameez to the knee with slits at the sides, the wide trousers that belong to it, and a dupatta that lies over the chest and hangs behind both shoulders. */
export const kameez = (body, robe) => {
  const trousers = loose(robe.trousers, true, (y) => 3.2 * smooth(5, 16, y) * smooth(90, 62, y)),
    one = tunic({
      hers: true,
      places: HERS,
      body,
      trousers,
      arms: robe.arms,
      low: 47,
      slits: 82,
      neck: [139, 146, 146.6, 1.5],
      sleeve: wrist(true, robe.arms) + 3,
      ease: (y) => lerp(1.5, 0.9, smooth(96, 122, y)),
      cuff: 0.9,
      swing: 4,
    });
  const before = along([
      [0, 117],
      [2.6, 117.6],
      [5, 120],
      [7.2, 125],
      [9.2, 132],
      [10.8, 142],
      [11.4, 152],
    ]),
    behind = along([
      [11.4, 152],
      [10.8, 142],
      [8.4, 120],
      [8, 104],
      [9, 60],
    ]),
    LONG = 130,
    half = (down) => 4.4 + 0.8 * bump(down, 0, 12) + 1.8 * smooth(80, 120, down);
  const front = (v) => v[2] > one.cut.middle(v[1]) + 0.5,
    on = (v) => {
      const x = Math.abs(v[0]);
      if (front(v)) {
        const [far, far2] = before(x, v[1]);
        return [far, far2];
      }
      const [far, down] = behind(x, v[1]);
      return [far, 30 + down];
    },
    field = (v) => {
      const [far, down] = on(v);
      return Math.abs(v[0]) > 17.5 && v[1] > 100
        ? -1
        : Math.min(half(down) - Math.abs(far), v[1] - 66 - 1.5 * Math.sin(v[0]));
    };
  const over = thinned(
    laid(
      one.outer,
      field,
      (v) => {
        const [far, down] = on(v);
        return 1 + 0.45 * Math.sin(far * 1.9 + down * 0.04);
      },
      (v) => {
        const [far, down] = on(v);
        return [
          v[0] < 0 ? 0.5 - (down / LONG) * 0.2 : 0.5 + (down / LONG) * 0.2,
          0.5 + held(far / half(down), -1, 1) * 0.045,
        ];
      },
    ),
    1000,
  );
  return {
    shapes: { top: joined(one.shape, lined(over, 0.35)), arms: robe.arms, trousers, legs: robe.legs },
    paints: (u, v) => {
      if (v > 0.61 && (u < 0.305 || u > 0.695)) {
        const x = Math.min(u, 1 - u);
        return {
          ink: 1,
          tone: 1 + 0.07 * Math.sin(x * 95 + v * 5) + 0.04 * Math.sin(x * 160 - v * 9) - 0.12 * bump(v, 0.955, 0.004),
        };
      }
      if (Math.abs(v - 0.5) < 0.052 && u > 0.29 && u < 0.71) {
        const far = (v - 0.5) / 0.045;
        const s = Math.abs(u - 0.5) / 0.2,
          fold = far * 5.5 + Math.sin(s * 9) * 0.5;
        return {
          ink: 1,
          tone:
            (1.02 -
              0.2 * Math.max(0, Math.sin(fold * 1.9)) ** 3 -
              0.13 * Math.max(0, Math.sin(fold * 3.1 + 1.3)) ** 4) *
            (1 - 0.16 * bump(Math.abs(far), 0.88, 0.035)),
        };
      }
      return one.paints(u, v) ?? (v > 0.375 && v < 0.605 && Math.abs(u - 0.5) > 0.13 ? { tone: 1 } : null); // the sleeve that she sees before her is another's and reaches further
    },
  };
};
/** A sari as most women in India wrap it: round the hips down to the feet, with pleats in front that are tucked in at the waist, then across the chest and over the left shoulder, from where the end hangs down the back. Under it a blouse with short sleeves that goes into the waist. */
const SARI = { waist: 104.5, hem: 3, end: 50, border: 3.4 };
export const sari = (body, other) => {
  const { waist, hem, end, border } = SARI,
    hip = bone(true, "thigh_l").y,
    under = joined(body.top, body.neck, body.trousers),
    limbs = joined(body.top, body.arms),
    own = weigher(joined(body.top, body.neck, body.arms)),
    neck = [137.5, 145.5, 147, 1.3],
    arm = 13.5,
    knee = bone(true, "calf_l").y;
  /** It goes with both thighs, and below the knees with the shins, or the feet would step out of it. */
  const hangs = (p) => {
    if (p.y >= hip) return own(p);
    const [whole, ...legs] = gown.shares({ x: p.x / 100, y: p.y / 100 }, { hip: hip / 100 }, own(p), PELVIS),
      low = 0.9 * smooth(knee + 4, knee - 26, p.y),
      free = whole[1] * (1 - low),
      more = 1 + (whole[1] - free) / Math.max(1e-6, legs[0][1] + legs[1][1]),
      all = legs.flatMap(([b, s], k) => [
        [b, s * more * (1 - low)],
        [SHINS[k], s * more * low],
      ]);
    return three([[whole[0], free], ...all]);
  };
  const skirtOf = (y, a, r) =>
    y > waist + 4
      ? r
      : r +
        smooth(hip, hem, y) * (3.6 + 0.9 * Math.cos(a * 9 + 0.6) + 1.6 * bump(a, 0.12, 0.3)) +
        0.5 * smooth(waist + 4, waist - 6, y);
  const blouse = shirt({
    hers: true,
    under,
    arms: limbs,
    low: waist - 7,
    arm,
    ease: () => 0.5,
    cuff: 0.55,
    neck,
    cell: [1.8, 1.8, 1.8],
    weigh: own,
    print: (part, p, s) =>
      s
        ? [
            part === "left"
              ? 0.38 + 0.1 * held(Math.abs(s.a) / Math.PI, 0, 1)
              : 0.62 - 0.1 * held(Math.abs(s.a) / Math.PI, 0, 1),
            0.745 + 0.05 * held(s.d / arm, 0, 1),
          ]
        : [
            0.5 + held(p.x / 18, -1, 1) * 0.14,
            part === "front" ? 0.99 - 0.08 * held((p.y - 95) / 55, 0, 1) : 0.82 + 0.08 * held((p.y - 95) / 55, 0, 1),
          ],
  });
  const cloth = shirt({
    hers: true,
    under,
    arms: limbs,
    low: hem,
    falls: hip + 3,
    arm: 9,
    ease: (y) => lerp(1.5, 1.05, smooth(100, 118, y)),
    cuff: 1.1,
    flare: skirtOf,
    neck: [150, 152, 152, 1.3],
    cell: [1.8, 1.8, 1.8],
    weigh: hangs,
    print: (part, p) => {
      const a = part === "back" ? wrap(Math.atan2(p.x, p.z + 1) - Math.PI) : Math.atan2(p.x, p.z + 1),
        v = lerp(0.575, 0.985, held((waist + 2 - p.y) / (waist + 2 - hem), 0, 1)),
        u = 0.165 + held(a / HALF, -1.1, 1.1) * 0.135;
      return [part === "back" ? u + 0.67 : u, v];
    },
  });
  const front = (v) => v[2] > cloth.middle(v[1]),
    slope = 1.55,
    long = Math.hypot(1, slope),
    low = waist - 1.5;
  /** How far below its upper edge a spot of the end is in front, and how far from both of its edges behind. */
  const below = (x, y) => (113 + (x + 16) * slope - y) / long,
    middle = (y) => lerp(8.5, 10, smooth(110, 146, y)),
    wide = (y) => lerp(9.5, 5.4, smooth(84, 143, y)),
    beside = (x, y) => wide(y) - Math.abs(x - middle(y));
  const over = (v) => {
    const [x, y] = v;
    if (Math.abs(x) > 17 && y > 112) return -1;
    const side = 15.4 - x + 40 * smooth(114, 108, y);
    return front(v)
      ? Math.min(below(x, y), side, y - low)
      : Math.max(
          Math.min(x < middle(y) || y < 96 ? beside(x, y) : side, y - end),
          Math.min(lerp(low, 115.3, held(-x / 14.5, 0, 1)) - y, 6 - x, y - low),
        );
  };
  /** What is in front and what is behind have a place each on the picture, so no triangle belongs to both. */
  const lies = (ahead) => (v) => {
    const [x, y] = v;
    return ahead
      ? [0.5 + held(x / 18, -1, 1) * 0.15, lerp(0.3, 0.02, held((y - 100) / 50, 0, 1))]
      : [0.5 + held(x / 20, -1, 1) * 0.15, lerp(0.32, 0.72, held((150 - y) / (150 - end), 0, 1))];
  };
  const skirt1 = thinned(
      clipped(cloth.shape, (v) => waist - v[1]),
      1800,
    ),
    rim = clipped(skirt1, (v) => 22 - v[1]),
    off = (v) =>
      (0.8 - 0.35 * smooth(120, 130, v[1])) * (front(v) || v[0] < -3 ? smooth(low - 1, low + 9, v[1]) : 1) +
      (front(v) ? 0 : 0.5 * smooth(120, 80, v[1]) * smooth(-3, 2, v[0]) * (1 + 0.6 * Math.sin(v[0] * 1.1))),
    wrapped = joined(
      ...[1, -1].map((s) =>
        thinned(
          laid(
            clipped(cloth.shape, (v) => s * (v[2] - cloth.middle(v[1]))),
            over,
            off,
            lies(s > 0),
          ),
          700,
        ),
      ),
    );
  return {
    shapes: {
      top: joined(thinned(blouse.shape, 900), lined(wrapped, 0.3)),
      arms: clipped(body.arms, (v) => onArm(true, v[0] < 0 ? -1 : 1)(v) - arm + 3),
      trousers: joined(skirt1, { ...lined(rim, 0.4), t: lined(rim, 0.4).t.slice(rim.t.length) }),
      legs: other.legs,
    },
    paints: (u, v) => {
      if (v > 0.565 && (u < 0.332 || u > 0.668)) {
        const back = u > 0.5,
          a = ((back ? u - 0.835 : u - 0.165) / 0.135) * HALF,
          y = lerp(waist + 2, hem, (v - 0.575) / 0.41),
          down = smooth(waist, waist - 25, y),
          pleats = back ? 0 : bump(a, 0.12, 0.24) ** 0.5 * smooth(0.55, 0.4, Math.abs(a - 0.12));
        const tone =
          (1 - 0.24 * pleats * Math.max(0, Math.sin((a - 0.12) * 40)) ** 2 + 0.06 * pleats) *
          (1 +
            0.05 * down * Math.sin(a * 9 + 0.6) +
            0.035 * Math.sin(a * 5 + y * (back ? 0.05 : 0.09)) -
            0.07 *
              Math.max(0, Math.sin(y * 0.16 + a * 3.2 + (back ? 1 : 0))) ** 4 *
              smooth(1.2, 0.5, Math.abs(a)) *
              (1 - pleats) -
            0.12 * bump(y, waist - 0.5, 1.2));
        return y < hem + border + 1.6
          ? { low: true, ink: 1, tone: tone * (1 - 0.2 * bump(y, hem + border + 1.4, 0.25)) }
          : { low: true, tone };
      }
      if (Math.abs(u - 0.5) > 0.172) return null;
      if (v > 0.735)
        return {
          ink: 1,
          tone: v > 0.805 ? 1 - 0.05 * Math.sin((u - 0.5) * 60) * Math.sin(v * 90) : 1 - 0.2 * bump(v, 0.787, 0.002),
        };
      if (v < 0.31) {
        const x = ((u - 0.5) / 0.15) * 18,
          y = lerp(150, 100, (v - 0.02) / 0.28),
          far = below(x, y),
          turn = Math.atan2(152 - y, 11 - x),
          folds = Math.max(0, Math.sin(turn * 26 + 0.6)) ** 2,
          tone = 1.03 - 0.17 * folds * smooth(4, 14, Math.hypot(152 - y, 11 - x)) - 0.06 * Math.sin(turn * 11);
        return far < border ? { ink: 1, tone: tone * (1 - 0.2 * bump(far, border - 0.2, 0.25)) } : { tone };
      }
      const x = ((u - 0.5) / 0.15) * 20,
        y = lerp(150, end, (v - 0.32) / 0.4),
        far = beside(x, y),
        across = (x - middle(y)) / wide(y),
        tone = 1.03 - 0.17 * Math.max(0, Math.sin(across * 9 + 0.5 + y * 0.01)) ** 2 - 0.05 * Math.sin(across * 17),
        edge = x < middle(y) ? far : 9;
      return (x > -2.2 && edge < border * 0.85) ||
        y < end + 7 ||
        (x < -2.2 && y > low && lerp(low, 115.3, held(-x / 14.5, 0, 1)) - y < border)
        ? { ink: 1, tone }
        : { tone };
    },
  };
};
/** A turban after the way that most Sikh men tie it: cloth laid round the head in turns that climb from over the ears to a point above the brow, each a finger higher than the one before, and the last spread over the crown. It hides the hair and the tops of the ears. */
const WOUND = { turns: 6, around: 72, rows: 34, top: 187, wide: 174.5 };
export const turban = (body) => {
  const skin = body.hair,
    axis = 1.4,
    ray = caster(new Float32Array(skin.v.flat()), skin.t.flat()),
    N = 48,
    table = new Map();
  /** How far out the head is at this height, ears and all. */
  const head = (y, a) => {
    const key = Math.round(y * 2) / 2;
    if (!table.has(key))
      table.set(
        key,
        band(
          Array.from({ length: N }, (_, k) => {
            const b = (k / N) * TURN,
              far = ray(v3(0, key, axis), v3(Math.sin(b), 0, Math.cos(b)), 14);
            return far === null ? null : new Vector2(Math.cos(b) * far, Math.sin(b) * far);
          }).filter(Boolean),
          N,
        ) ?? Array(N).fill(1),
      );
    const row = table.get(key),
      s = ((((a / TURN) % 1) + 1) % 1) * N,
      k = Math.floor(s);
    return lerp(row[k % N], row[(k + 1) % N], s - k);
  };
  const { turns, top, wide } = WOUND,
    rim = (a) => {
      const t = Math.abs(a);
      return t < 1.75
        ? lerp(175.4, 165.8, smooth(0, 1.75, t) * 0.55 + (t / 1.75) * 0.45)
        : lerp(165.8, 162.2, smooth(1.75, 3.0, t));
    };
  /** Which turn of the cloth a spot is on: whole numbers are its lower edges. The two sides meet above the brow, one over the other. */
  const seam = (t) => lerp(-0.1, 0.36, t / 0.74),
    layer = (a, t) => {
      const b = a - seam(t),
        far = Math.abs(b),
        left = b > 0;
      return (turns * t) / lerp(0.74, 0.3, Math.min(1, far / 2.3)) + (left ? 0.5 : 0) * smooth(2.6, 2.1, far);
    };
  /** As wide as the head is anywhere under the cloth: not lower, or the nose pushes it out over the brow. */
  const most = (a) => {
    let m = 0;
    for (let y = Math.max(165, rim(a)); y < 180; y += 1) m = Math.max(m, head(y, a));
    return m + lerp(1.3, 2, smooth(0.6, 1.8, Math.abs(a))) - 0.3 * smooth(2.2, 3.1, Math.abs(a));
  };
  const lift = (a, t) => {
    const q = layer(a, t);
    return q > turns + 0.5 ? 0.12 : 0.42 * (1 - (q - Math.floor(q))) * smooth(0, 0.05, t);
  };
  const spot = (a, t) => {
    const low = rim(a),
      from = Math.max(wide, low + 4.5),
      y = t < 0.34 ? lerp(low, from, t / 0.34) : null,
      big = most(a);
    if (y !== null) {
      const s = t / 0.34,
        r = lerp(head(low, a) + 0.7, big, Math.sin(s * HALF) ** 0.8) + lift(a, t);
      return [r, y];
    }
    const s = ((t - 0.34) / 0.66) * HALF;
    return [
      big * Math.cos(s) ** 0.86 + lift(a, t) * Math.cos(s),
      from + (top - from) * Math.sin(s) + lift(a, t) * Math.sin(s),
    ];
  };
  const rows = Array.from({ length: WOUND.rows + 1 }, (_, k) => k / WOUND.rows),
    ring = (f, v) =>
      Array.from({ length: WOUND.around + 1 }, (_, k) => {
        const a = (k / WOUND.around) * TURN - Math.PI,
          [r, y] = f(a);
        return { v: [Math.sin(a) * r, y, axis + Math.cos(a) * r], uv: [0.01 + (0.98 * k) / WOUND.around, v] };
      });
  const shape = sheeted(
    [
      ring((a) => [head(rim(a), a) - 1, rim(a) + 0.8], 0.97),
      ring((a) => [head(rim(a), a) + 0.3, rim(a) - 0.1], 0.975),
      ...rows.map((t) => ring((a) => spot(a, t), 0.98 - 0.97 * t)),
    ],
    () => [[at("head"), 1]],
    { closed: true },
  );
  /** The skin under it is not needed, but for what one sees below its rim. */
  const bare = clipped(skin, (v) => rim(Math.atan2(v[0], v[2] - axis)) + 2.2 - v[1]);
  return {
    shapes: { hair: bare, strands: { ...shape, to: undefined } },
    paints: (u, v) => {
      const a = ((u - 0.01) / 0.98) * TURN - Math.PI,
        t = held((0.98 - v) / 0.97, 0, 1),
        q = layer(a, t),
        w = q - Math.floor(q),
        b = a - seam(t);
      if (q > turns + 0.5) {
        const s = q - turns;
        return {
          tone:
            1 +
            0.05 * Math.sin(a * 5 + t * 9) * smooth(1, 0.75, t) +
            0.03 * Math.sin(a * 9 - t * 6) * smooth(1, 0.8, t) -
            0.1 * bump(s, 0.5, 0.1),
        };
      }
      return {
        tone:
          (1.05 - 0.5 * smooth(0.62, 1, w) ** 2 + 0.05 * Math.sin(w * 15 + Math.sin(a * 3) * 1.5) * (1 - w)) *
          (1 - 0.18 * bump(b, -0.012, 0.016) * smooth(0.03, 0.08, t) * smooth(0.75, 0.6, t)) *
          (1 - 0.25 * smooth(0.03, 0, t)),
      };
    },
  };
};
