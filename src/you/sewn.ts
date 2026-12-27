// @ts-nocheck
import { Vector2, Vector3 } from "three";
import { band, caster, closest, evened } from "../people/tailor.ts";
import frame from "./frame.json" with { type: "json" };

/** Clothes that are cut and sewn here, on the raw shapes of bake-parts.py: in centimetres, with the bones of frame.json. */
const TURN = Math.PI * 2,
  AROUND = 56,
  ROUND = 20,
  v3 = (x, y, z) => new Vector3(x, y, z),
  lerp = (a, b, t) => a + (b - a) * t,
  held = (v, a, b) => Math.min(b, Math.max(a, v)),
  smooth = (a, b, v) => {
    const t = held((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
const KEYS = ["v", "n", "uv", "j", "w"];
export const bone = (hers, name) =>
  v3(...frame[hers ? "hers" : "his"].rest[frame.bones.indexOf(name)]).multiplyScalar(100);
/** Several shapes as one. */
export const joined = (...all) => {
  const out = { v: [], n: [], uv: [], j: [], w: [], t: [] };
  for (const m of all) {
    const base = out.v.length;
    for (const k of KEYS) for (const e of m[k]) out[k].push(e);
    for (const t of m.t) out.t.push(t.map((q) => q + base));
  }
  return out;
};
/** The part of a shape where the field is above zero, cut through its triangles. */
export const clipped = (m, field) => {
  const out = Object.fromEntries(KEYS.map((k) => [k, [...m[k]]])),
    f = m.v.map((v, k) => field(v, k)),
    made = new Map(),
    t = [];
  const between = (a, b) => {
    const key = a < b ? `${a} ${b}` : `${b} ${a}`;
    let k = made.get(key);
    if (k === undefined) {
      const s = f[a] / (f[a] - f[b]);
      k = out.v.length;
      for (const q of KEYS)
        out[q].push(
          q === "j" || q === "w" ? out[q][s < 0.5 ? a : b] : out[q][a].map((x, d) => lerp(x, out[q][b][d], s)),
        );
      f.push(0);
      made.set(key, k);
    }
    return k;
  };
  for (const tri of m.t) {
    const ring = [];
    for (let k = 0; k < 3; k += 1) {
      const a = tri[k],
        b = tri[(k + 1) % 3];
      if (f[a] >= 0) ring.push(a);
      if (f[a] >= 0 !== f[b] >= 0) ring.push(between(a, b));
    }
    for (let k = 1; k + 1 < ring.length; k += 1) t.push([ring[0], ring[k], ring[k + 1]]);
  }
  return { ...out, t };
};
const surface = (m, takes = () => true) => {
  const at = new Float32Array(m.v.flat());
  return caster(at, m.t.filter((t) => t.every((k) => takes(m.v[k]))).flat());
};
export const weigher = (m, takes = () => true) => {
  const among = m.v.flatMap((v, k) => (takes(v) ? [k] : [])),
    near = closest(new Float32Array(m.v.flat()), among, (k) =>
      m.j[k].map((b, q) => [b, m.w[k][q]]).filter(([, w]) => w > 0.01),
    );
  return (p) => near(p);
};
const axis = (hers) => {
  const spine = ["pelvis", "spine_02", "spine_04", "neck_01", "head"].map((n) => bone(hers, n));
  return (y) => {
    let k = 0;
    while (k < spine.length - 2 && spine[k + 1].y < y) k += 1;
    const a = spine[k],
      b = spine[k + 1];
    return lerp(a.z, b.z, held((y - a.y) / (b.y - a.y), 0, 1));
  };
};
/** Fits the place on a picture to numbers of a spot, by least squares. */
const fitted = (rows, uv) => {
  const n = rows[0].length,
    A = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n + 2 }, (_, j) => rows.reduce((s, r, k) => s + r[i] * (j < n ? r[j] : uv[k][j - n]), 0)),
    );
  for (let i = 0; i < n; i += 1) {
    const best = A.slice(i).reduce((b, r, k) => (Math.abs(r[i]) > Math.abs(A[b][i]) ? k + i : b), i);
    [A[i], A[best]] = [A[best], A[i]];
    for (let r = 0; r < n; r += 1)
      if (r !== i) {
        const f = A[r][i] / A[i][i];
        for (let c = i; c < n + 2; c += 1) A[r][c] -= f * A[i][c];
      }
  }
  return (row) => [0, 1].map((d) => row.reduce((s, x, i) => s + (x * A[i][n + d]) / A[i][i], 0));
};
/** The skin of a field of numbers, positive inside, on a grid of `cell` centimetres between two corners: one spot in every cell that it goes through (surface nets), lit by the slope of the field. */
const skinned = (field, [low, high], cell) => {
  const n = low.map((v, d) => Math.ceil((high[d] - v) / cell[d]) + 1),
    at = (i, j, k) => i + n[0] * (j + n[1] * k),
    spot = (i, j, k) => [low[0] + i * cell[0], low[1] + j * cell[1], low[2] + k * cell[2]],
    f = new Float32Array(n[0] * n[1] * n[2]),
    own = new Map(),
    v = [],
    t = [];
  for (let k = 0; k < n[2]; k += 1)
    for (let j = 0; j < n[1]; j += 1) for (let i = 0; i < n[0]; i += 1) f[at(i, j, k)] = field(...spot(i, j, k));
  const EDGES = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((a) => [1, 2, 4].flatMap((b) => (a & b ? [] : [[a, a | b]])));
  for (let k = 0; k + 1 < n[2]; k += 1)
    for (let j = 0; j + 1 < n[1]; j += 1)
      for (let i = 0; i + 1 < n[0]; i += 1) {
        const c = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => f[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]),
          sum = [0, 0, 0];
        let count = 0;
        for (const [p, q] of EDGES)
          if (c[p] > 0 !== c[q] > 0) {
            const s = c[p] / (c[p] - c[q]);
            [0, 1, 2].forEach((d) => {
              sum[d] += lerp((p >> d) & 1, (q >> d) & 1, s);
            });
            count += 1;
          }
        if (count) {
          own.set(at(i, j, k), v.length);
          v.push(spot(i, j, k).map((x, d) => x + (sum[d] / count) * cell[d]));
        }
      }
  for (let k = 1; k + 1 < n[2]; k += 1)
    for (let j = 1; j + 1 < n[1]; j += 1)
      for (let i = 1; i + 1 < n[0]; i += 1)
        [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ].forEach(([x, y, z], d) => {
          const a = f[at(i, j, k)] > 0,
            b = f[at(i + x, j + y, k + z)] > 0;
          if (a === b) return;
          const [p, q] = [
              [0, 1, 0],
              [0, 0, 1],
              [1, 0, 0],
            ].map((_, r) => [(d + r + 1) % 3].map((e) => [e === 0, e === 1, e === 2].map(Number))[0]),
            four = [
              [1, 1],
              [0, 1],
              [0, 0],
              [1, 0],
            ].map(([g, h]) => own.get(at(i - g * p[0] - h * q[0], j - g * p[1] - h * q[1], k - g * p[2] - h * q[2])));
          t.push(
            ...(a
              ? [
                  [four[0], four[1], four[2]],
                  [four[0], four[2], four[3]],
                ]
              : [
                  [four[0], four[2], four[1]],
                  [four[0], four[3], four[2]],
                ]),
          );
        });
  return {
    v,
    t,
    n: v.map((p) =>
      v3(
        ...[0, 1, 2].map(
          (d) => field(...p.map((x, e) => x - (e === d) * 0.6)) - field(...p.map((x, e) => x + (e === d) * 0.6)),
        ),
      )
        .normalize()
        .toArray(),
    ),
  };
};
/** How far from the middle line of an arm: down it, round it and out. */
const armed = (hers, sign) => {
  const joints = ["upperarm", "lowerarm", "hand"].map((n) => bone(hers, `${n}_${sign > 0 ? "l" : "r"}`)),
    long = [joints[0].distanceTo(joints[1]), joints[1].distanceTo(joints[2])],
    line = (d) =>
      d < long[0]
        ? joints[0].clone().lerp(joints[1], d / long[0])
        : joints[1].clone().lerp(joints[2], (d - long[0]) / long[1]),
    heading = (d) =>
      line(d + 5)
        .sub(line(d - 5))
        .normalize(),
    sides = (d) => {
      const z = heading(d),
        x = v3(0, 0, 1).addScaledVector(z, -z.z).normalize();
      return [x, z.clone().cross(x)];
    };
  const down = (p) => {
    let d = held(p.clone().sub(joints[0]).dot(heading(0)), -30, long[0] + long[1]);
    for (let n = 0; n < 3; n += 1) d += p.clone().sub(line(d)).dot(heading(d));
    return d;
  };
  return {
    line,
    sides,
    down,
    long: long[0] + long[1],
    round: (p) => {
      const d = down(p),
        o = p.clone().sub(line(d)),
        [x, y] = sides(d),
        a = o.dot(x),
        b = o.dot(y);
      return { d, a: Math.atan2(b, a), r: Math.hypot(a, b) };
    },
  };
};
/** Between the numbers of rows that go once round. */
const table = (rows, from, step) => (y, a) => {
  const n = rows[0].length,
    t = held((y - from) / step, 0, rows.length - 1.001),
    i = Math.floor(t),
    s = ((((a / TURN) % 1) + 1) % 1) * n,
    k = Math.floor(s),
    f = s - k,
    on = (r) => rows[r][k % n] * (1 - f) + rows[r][(k + 1) % n] * f;
  return lerp(on(i), on(i + 1), t - i);
};
/**
 * A shirt or a dress over a body, in one piece with its sleeves. `under` is whom it is cut for, `ease(y)` how loose it is and `flare(y, a, r)` what becomes of its width; `over` are clothes that it has to meet at `low` and at the end of the sleeve, `arm`.
 * Below `falls` it hangs from what is widest above. `neck` tells how high its edge lies in front, at the side and behind, and how pointed that is. `print` gives a spot its place on the picture, by the part it belongs to.
 */
export const shirt = ({
  hers,
  under,
  arms,
  over,
  low,
  falls = 0,
  arm,
  ease,
  cuff = ease(100),
  flare = (_, __, r) => r,
  neck,
  print,
  cell = [2, 2, 2],
  weigh,
}) => {
  const middle = axis(hers),
    shoulder = bone(hers, "upperarm_l"),
    way = (a) => v3(Math.sin(a), 0, Math.cos(a)),
    trunk = surface(under, (v) => Math.abs(v[0]) < shoulder.x + 1 || v[1] < 84),
    meets = over && surface(over, (v) => Math.abs(v[0]) < shoulder.x + 3),
    STEP = 1.2,
    bottom = low - 3;
  const heights = Array.from({ length: Math.ceil((neck[2] + 4 - bottom) / STEP) + 1 }, (_, k) => bottom + k * STEP),
    reach = heights.map((y) => {
      const from = v3(0, y, middle(y)),
        near = over ? smooth(low + 30, low + 3, y) : 0;
      return band(
        Array.from({ length: AROUND }, (_, k) => {
          const a = (k / AROUND) * TURN,
            own = trunk(from, way(a), 40),
            theirs = near > 0 ? meets(from, way(a), 40) : null,
            r = own === null ? theirs : lerp(own + ease(y), theirs ?? own + ease(y), near);
          return r === null ? null : new Vector2(Math.cos(a) * r, Math.sin(a) * r);
        }).filter(Boolean),
        AROUND,
      );
    });
  for (let k = 1; k < reach.length; k += 1) reach[k] ??= reach[k - 1];
  for (let k = reach.length - 2; k >= 0; k -= 1) {
    reach[k] ??= reach[k + 1];
    if (heights[k] < falls) reach[k] = reach[k].map((r, q) => Math.max(r, reach[k + 1][q]));
  }
  const radius = table(evened(reach, 3), bottom, STEP),
    wide = (y, a) => flare(y, a, radius(y, a));
  const sleeves = [1, -1].map((sign) => {
    const own = armed(hers, sign),
      mine = (v) => v[0] * sign > shoulder.x * 0.72,
      skin = surface(arms, mine),
      cloth = over && surface(over, mine),
      along = Array.from({ length: Math.ceil(arm / 1.5) + 3 }, (_, k) => k * 1.5);
    const girth = along.map((d) => {
      const [x, y] = own.sides(d),
        o = own.line(d),
        near = cloth ? smooth(arm - 15, arm - 2, d) : 0;
      return band(
        Array.from({ length: ROUND }, (_, k) => {
          const a = (k / ROUND) * TURN,
            w = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)),
            s = skin(o, w, 11),
            theirs = near > 0 ? cloth(o, w, 12) : null,
            r = s === null ? theirs : lerp(s + cuff, theirs ?? s + cuff, near);
          return r === null ? null : new Vector2(Math.cos(a) * r, Math.sin(a) * r);
        }).filter(Boolean),
        ROUND,
      );
    });
    for (let k = girth.length - 2; k >= 0; k -= 1) girth[k] ??= girth[k + 1];
    return { ...own, girth: table(evened(girth, 3), 0, 1.5) };
  });
  const body = (p) => {
    const z = p.z - middle(p.y),
      a = Math.atan2(p.x, z),
      r = wide(p.y, a),
      lean = wide(p.y + 0.5, a) - wide(p.y - 0.5, a);
    return (r - Math.hypot(p.x, z)) / Math.hypot(1, lean);
  };
  const limb = (p) => {
      const s = sleeves[p.x < 0 ? 1 : 0],
        { d, a, r } = s.round(p);
      return d < -4 ? -9 : Math.min(s.girth(d, a) - r, d + 4);
    },
    blend = (a, b, k) => {
      const h = held(0.5 + (0.5 * (a - b)) / k, 0, 1);
      return lerp(b, a, h) + k * h * (1 - h);
    };
  const field = (x, y, z) => {
    const p = v3(x, y, z),
      a = body(p);
    return Math.abs(x) < 10 || (y < 90 && Math.abs(x) < shoulder.x) ? a : blend(a, limb(p), 2.5);
  };
  const tip = sleeves[0].line(arm + 3),
    raw = skinned(
      field,
      [
        [-tip.x - 9, bottom + 0.5, -34],
        [tip.x + 9, neck[2] + 3.5, 34],
      ],
      cell,
    );
  const edge = (a) => {
    const c = Math.cos(a);
    return c > 0 ? lerp(neck[1], neck[0], c ** neck[3]) : lerp(neck[1], neck[2], (-c) ** 1.5);
  };
  /** Front, back or a sleeve: every triangle belongs to one, for each has its own place on the picture. */
  const partOf = (p) => {
      if (Math.abs(p.x) > shoulder.x * 0.9 && limb(p) > body(p)) return p.x < 0 ? "right" : "left";
      return p.z >= middle(p.y) ? "front" : "back";
    },
    out = { v: [], n: [], uv: [], j: [], w: [], t: [] },
    made = new Map(),
    P = raw.v.map((v) => v3(...v)),
    shares = P.map((p) => [...weigh(p).slice(0, 4), [0, 0], [0, 0], [0, 0], [0, 0]].slice(0, 4));
  for (const tri of raw.t) {
    const part = partOf(P[tri[0]].clone().add(P[tri[1]]).add(P[tri[2]]).divideScalar(3));
    out.t.push(
      tri.map((k) => {
        const key = `${k} ${part}`;
        if (!made.has(key)) {
          made.set(key, out.v.length);
          const p = P[k],
            s = part === "left" || part === "right" ? sleeves[part === "left" ? 0 : 1].round(p) : null;
          out.v.push(raw.v[k]);
          out.n.push(raw.n[k]);
          out.uv.push(print(part, p, s));
          out.j.push(shares[k].map(([b]) => b));
          out.w.push(shares[k].map(([, w]) => w));
        }
        return made.get(key);
      }),
    );
  }
  const cut = clipped(
    clipped(out, (v) => Math.min(v[1] - low, edge(Math.atan2(v[0], v[2] - middle(v[1]))) - v[1])),
    (v) => (Math.abs(v[0]) < shoulder.x + Math.max(0, 118 - v[1]) ? 1 : arm - sleeves[v[0] < 0 ? 1 : 0].down(v3(...v))),
  );
  return { shape: cut, edge, middle, radius: wide, sleeves };
};
/** How far down the arm a spot is, and how it lies round it: as `bodice` counts. */
export const onArm = (hers, sign) => {
  const [a, b, c] = ["upperarm", "lowerarm", "hand"].map((n) => bone(hers, `${n}_${sign > 0 ? "l" : "r"}`)),
    one = a.distanceTo(b);
  return (v) => {
    const p = v3(...v),
      z = b.clone().sub(a).normalize(),
      d = p.clone().sub(a).dot(z),
      z2 = c.clone().sub(b).normalize(),
      far = p.clone().sub(b).dot(z2);
    return d < one ? d : one + Math.max(0, far);
  };
};

/** The light of a shape evened over `reach` centimetres, so that nobody sees where two pieces go into each other. `where` leaves the rest as it is. */
const softened = (m, reach, where) => ({
  ...m,
  n: m.n.map((n, k) => {
    if (!where(m.v[k])) return n;
    const own = v3(...n),
      sum = own.clone().multiplyScalar(0.2),
      at = v3(...m.v[k]);
    m.v.forEach((v, q) => {
      const d = (v[0] - at.x) ** 2 + (v[1] - at.y) ** 2 + (v[2] - at.z) ** 2;
      if (d < 9 * reach * reach) {
        const o = v3(...m.n[q]),
          dot = o.dot(own);
        if (dot > 0) sum.addScaledVector(o, dot * Math.exp(-d / 2 / reach / reach));
      }
    });
    return sum.normalize().toArray();
  }),
});
/** Her dress was made to be worn under her scarf and has no shoulders. With other hair a shirt of its own cloth closes it; `open` is what it was. */
export const closes = (shapes, body) => {
  const LOW = 101,
    ARM = 19,
    dress = shapes.top,
    down = (v) => armed(true, v[0] < 0 ? -1 : 1).down(v3(...v)),
    sleeve = (v) => v[1] > 96 && Math.abs(v[0]) > 17.5 + Math.max(0, 118 - v[1]);
  const isle = (u0, v0, u1, v1) =>
      dress.uv.map(([u, v], k) => (u > u0 && u < u1 && v > v0 && v < v1 ? k : -1)).filter((k) => k >= 0),
    panel = (list) =>
      fitted(
        list.map((k) => [dress.v[k][0], dress.v[k][1], 1]),
        list.map((k) => dress.uv[k]),
      ),
    panels = { front: panel(isle(0.36, 0.6, 0.64, 0.98)), back: panel(isle(0.37, 0.02, 0.63, 0.42)) };
  const print = (part, p, s) => {
    const [u, v] = panels[s ? (Math.abs(s.a) < Math.PI / 2 ? "front" : "back") : part]([
      held(p.x, -16, 16),
      s ? 126 : Math.min(p.y, 138),
      1,
    ]);
    return [held(u, 0.36, 0.64), part === "front" ? Math.max(v, 0.45) : Math.min(v, 0.42)];
  };
  const kept = clipped(dress, (v) => (sleeve(v) ? down(v) - ARM : LOW - v[1])),
    under = joined(body.top, body.neck),
    arms = joined(body.top, body.arms),
    { shape } = shirt({
      hers: true,
      under,
      arms,
      over: dress,
      low: LOW,
      arm: ARM,
      ease: () => 0.9,
      neck: [139.5, 147.2, 148, 1.3],
      print,
      weigh: weigher(joined(under, body.arms)),
    });
  return {
    ...shapes,
    open: dress,
    top: softened(joined(kept, shape), 1.6, (v) =>
      sleeve(v) ? Math.abs(down(v) - ARM) < 4 : Math.abs(v[1] - LOW) < 4,
    ),
  };
};
