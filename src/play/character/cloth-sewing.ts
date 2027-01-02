import { MathUtils, Vector2, Vector3 } from "three";
import frame from "../../life/people/frame.json" with { type: "json" };
import { band, caster, closest, evened, type Shares } from "../../life/people/tailor.ts";
import type { RawShape } from "./body-packing.ts";

type Skinned = { v: number[][]; n: number[][]; t: number[][] };
export type Round = { d: number; a: number; r: number };
type Armed = {
  long: number;
  sides: (d: number) => [Vector3, Vector3];
  round: (p: Vector3) => Round;
  line: (d: number) => Vector3;
  down: (p: Vector3) => number;
};
type Sleeve = Armed & { girth: (d: number, a: number) => number };
const needed = <T>(value: T | null | undefined, what: string): T => {
  if (value === null || value === undefined) throw new Error(what);
  return value;
};

const TURN = Math.PI * 2,
  AROUND = 56,
  ROUND = 20;
export const held = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
export const v3 = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const smooth = (a: number, b: number, v: number): number => {
  const t = held((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const KEYS = ["v", "n", "uv", "j", "w"];
export const bone = (hers: boolean, name: string): Vector3 => {
  const [x, y, z] = frame[hers ? "hers" : "his"].rest[frame.bones.indexOf(name)];
  return v3(x, y, z).multiplyScalar(100);
};
export const joined = (...all: RawShape[]): RawShape => {
  const out: RawShape = { v: [], n: [], uv: [], j: [], w: [], t: [] };
  for (const m of all) {
    const base = out.v.length;
    for (const k of KEYS)
      for (const e of m[k as keyof RawShape] as number[][]) (out[k as keyof RawShape] as number[][]).push(e);
    for (const t of m.t) out.t.push(t.map((q) => q + base));
  }
  return out;
};
export const clipped = (m: RawShape, field: (v: number[], k: number) => number): RawShape => {
  const out: RawShape = { v: [...m.v], n: [...m.n], uv: [...m.uv], j: [...m.j], w: [...m.w], t: [] },
    f = m.v.map((v, k) => field(v, k)),
    made = new Map<string, number>(),
    t: number[][] = [];
  const between = (a: number, b: number): number => {
    const key = a < b ? `${a} ${b}` : `${b} ${a}`;
    let k = made.get(key);
    if (k === undefined) {
      const s = f[a] / (f[a] - f[b]);
      k = out.v.length;
      for (const q of KEYS) {
        const list = out[q as keyof RawShape] as number[][];
        list.push(
          q === "j" || q === "w" ? list[s < 0.5 ? a : b] : list[a].map((x, d) => MathUtils.lerp(x, list[b][d], s)),
        );
      }
      f.push(0);
      made.set(key, k);
    }
    return k;
  };
  for (const tri of m.t) {
    const ring: number[] = [];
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
const surface = (m: RawShape, takes: (v: number[]) => boolean = () => true) => {
  const at = new Float32Array(m.v.flat());
  return caster(at, m.t.filter((t) => t.every((k) => takes(m.v[k]))).flat());
};
export const weigher = (m: RawShape, takes: (v: number[]) => boolean = () => true): ((p: Vector3) => Shares) => {
  const among = m.v.flatMap((v, k) => (takes(v) ? [k] : [])),
    near = closest(new Float32Array(m.v.flat()), among, (k) =>
      m.j[k].map((b, q): [number, number] => [b, m.w[k][q]]).filter(([, w]) => w > 0.01),
    );
  return (p: Vector3): Shares => near(p);
};
const axis = (hers: boolean): ((y: number) => number) => {
  const spine = ["pelvis", "spine_02", "spine_04", "neck_01", "head"].map((n) => bone(hers, n));
  return (y: number): number => {
    let k = 0;
    while (k < spine.length - 2 && spine[k + 1].y < y) k += 1;
    const a = spine[k],
      b = spine[k + 1];
    return MathUtils.lerp(a.z, b.z, held((y - a.y) / (b.y - a.y), 0, 1));
  };
};
export const fitted = (rows: number[][], uv: number[][]): ((row: number[]) => number[]) => {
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
  return (row: number[]): number[] => [0, 1].map((d) => row.reduce((s, x, i) => s + (x * A[i][n + d]) / A[i][i], 0));
};
const skinned = (
  field: (x: number, y: number, z: number) => number,
  [low, high]: [number[], number[]],
  cell: number[],
): Skinned => {
  const n = low.map((v, d) => Math.ceil((high[d] - v) / cell[d]) + 1),
    at = (i: number, j: number, k: number): number => i + n[0] * (j + n[1] * k),
    spot = (i: number, j: number, k: number): [number, number, number] => [
      low[0] + i * cell[0],
      low[1] + j * cell[1],
      low[2] + k * cell[2],
    ],
    f = new Float32Array(n[0] * n[1] * n[2]),
    own = new Map<number, number>(),
    v: number[][] = [],
    t: number[][] = [];
  for (let k = 0; k < n[2]; k += 1)
    for (let j = 0; j < n[1]; j += 1)
      for (let i = 0; i < n[0]; i += 1) {
        const [x, y, z] = spot(i, j, k);
        f[at(i, j, k)] = field(x, y, z);
      }
  const EDGES: [number, number][] = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((a) =>
    [1, 2, 4].flatMap((b): [number, number][] => (a & b ? [] : [[a, a | b]])),
  );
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
              sum[d] += MathUtils.lerp((p >> d) & 1, (q >> d) & 1, s);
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
            ].map(([g, h]) =>
              needed(
                own.get(at(i - g * p[0] - h * q[0], j - g * p[1] - h * q[1], k - g * p[2] - h * q[2])),
                "missing corner",
              ),
            );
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
    n: v.map((p) => {
      const way = [0, 1, 2].map(
        (d) =>
          field(p[0] - Number(d === 0) * 0.6, p[1] - Number(d === 1) * 0.6, p[2] - Number(d === 2) * 0.6) -
          field(p[0] + Number(d === 0) * 0.6, p[1] + Number(d === 1) * 0.6, p[2] + Number(d === 2) * 0.6),
      );
      return v3(way[0], way[1], way[2]).normalize().toArray();
    }),
  };
};
export const armed = (hers: boolean, sign: number): Armed => {
  const joints = ["upperarm", "lowerarm", "hand"].map((n) => bone(hers, `${n}_${sign > 0 ? "l" : "r"}`)),
    long = [joints[0].distanceTo(joints[1]), joints[1].distanceTo(joints[2])],
    line = (d: number): Vector3 =>
      d < long[0]
        ? joints[0].clone().lerp(joints[1], d / long[0])
        : joints[1].clone().lerp(joints[2], (d - long[0]) / long[1]),
    heading = (d: number): Vector3 =>
      line(d + 5)
        .sub(line(d - 5))
        .normalize(),
    sides = (d: number): [Vector3, Vector3] => {
      const z = heading(d),
        x = v3(0, 0, 1).addScaledVector(z, -z.z).normalize();
      return [x, z.clone().cross(x)];
    };
  const down = (p: Vector3): number => {
    let d = held(p.clone().sub(joints[0]).dot(heading(0)), -30, long[0] + long[1]);
    for (let n = 0; n < 3; n += 1) d += p.clone().sub(line(d)).dot(heading(d));
    return d;
  };
  return {
    line,
    sides,
    down,
    long: long[0] + long[1],
    round: (p: Vector3): Round => {
      const d = down(p),
        o = p.clone().sub(line(d)),
        [x, y] = sides(d),
        a = o.dot(x),
        b = o.dot(y);
      return { d, a: Math.atan2(b, a), r: Math.hypot(a, b) };
    },
  };
};
const table =
  (rows: number[][], from: number, step: number): ((y: number, a: number) => number) =>
  (y: number, a: number): number => {
    const n = rows[0].length,
      t = held((y - from) / step, 0, rows.length - 1.001),
      i = Math.floor(t),
      s = ((((a / TURN) % 1) + 1) % 1) * n,
      k = Math.floor(s),
      f = s - k,
      on = (r: number): number => rows[r][k % n] * (1 - f) + rows[r][(k + 1) % n] * f;
    return MathUtils.lerp(on(i), on(i + 1), t - i);
  };
interface Shirt {
  hers: boolean;
  under: RawShape;
  arms: RawShape;
  over?: RawShape | null | false;
  low: number;
  falls?: number;
  arm: number;
  ease: (y: number) => number;
  cuff?: number;
  flare?: (y: number, a: number, r: number) => number;
  neck: [number, number, number, number];
  print: (part: string, p: Vector3, s: Round | null) => number[];
  cell?: number[];
  weigh: (p: Vector3) => Shares;
}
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
}: Shirt) => {
  const middle = axis(hers),
    shoulder = bone(hers, "upperarm_l"),
    way = (a: number): Vector3 => v3(Math.sin(a), 0, Math.cos(a)),
    trunk = surface(under, (v) => Math.abs(v[0]) < shoulder.x + 1 || v[1] < 84),
    meets = over ? surface(over, (v) => Math.abs(v[0]) < shoulder.x + 3) : null,
    STEP = 1.2,
    bottom = low - 3;
  const heights = Array.from({ length: Math.ceil((neck[2] + 4 - bottom) / STEP) + 1 }, (_, k) => bottom + k * STEP),
    reach: (number[] | null)[] = heights.map((y) => {
      const from = v3(0, y, middle(y)),
        near = over ? smooth(low + 30, low + 3, y) : 0;
      return band(
        Array.from({ length: AROUND }, (_, k) => {
          const a = (k / AROUND) * TURN,
            own = trunk(from, way(a), 40),
            theirs = near > 0 && meets ? meets(from, way(a), 40) : null,
            r = own === null ? theirs : MathUtils.lerp(own + ease(y), theirs ?? own + ease(y), near);
          return r === null ? null : new Vector2(Math.cos(a) * r, Math.sin(a) * r);
        }).filter((p): p is Vector2 => p !== null),
        AROUND,
      );
    });
  for (let k = 1; k < reach.length; k += 1) reach[k] ??= reach[k - 1];
  for (let k = reach.length - 2; k >= 0; k -= 1) {
    reach[k] ??= reach[k + 1];
    if (heights[k] < falls)
      reach[k] = needed(reach[k], "missing ring").map((r, q) => Math.max(r, needed(reach[k + 1], "missing ring")[q]));
  }
  const radius = table(
      evened(
        heights.map((_y, k) => reach[k] ?? []),
        3,
      ),
      bottom,
      STEP,
    ),
    wide = (y: number, a: number): number => flare(y, a, radius(y, a));
  const sleeves: Sleeve[] = [1, -1].map((sign) => {
    const own = armed(hers, sign),
      mine = (v: number[]): boolean => v[0] * sign > shoulder.x * 0.72,
      skin = surface(arms, mine),
      cloth = over ? surface(over, mine) : null,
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
            theirs = near > 0 && cloth ? cloth(o, w, 12) : null,
            r = s === null ? theirs : MathUtils.lerp(s + cuff, theirs ?? s + cuff, near);
          return r === null ? null : new Vector2(Math.cos(a) * r, Math.sin(a) * r);
        }).filter((p): p is Vector2 => p !== null),
        ROUND,
      );
    });
    for (let k = girth.length - 2; k >= 0; k -= 1) girth[k] ??= girth[k + 1];
    return {
      ...own,
      girth: table(
        evened(
          girth.map((g) => g ?? []),
          3,
        ),
        0,
        1.5,
      ),
    };
  });
  const body = (p: Vector3): number => {
    const z = p.z - middle(p.y),
      a = Math.atan2(p.x, z),
      r = wide(p.y, a),
      lean = wide(p.y + 0.5, a) - wide(p.y - 0.5, a);
    return (r - Math.hypot(p.x, z)) / Math.hypot(1, lean);
  };
  const limb = (p: Vector3): number => {
      const s = sleeves[p.x < 0 ? 1 : 0],
        { d, a, r } = s.round(p);
      return d < -4 ? -9 : Math.min(s.girth(d, a) - r, d + 4);
    },
    blend = (a: number, b: number, k: number): number => {
      const h = held(0.5 + (0.5 * (a - b)) / k, 0, 1);
      return MathUtils.lerp(b, a, h) + k * h * (1 - h);
    };
  const field = (x: number, y: number, z: number): number => {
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
  const edge = (a: number): number => {
    const c = Math.cos(a);
    return c > 0 ? MathUtils.lerp(neck[1], neck[0], c ** neck[3]) : MathUtils.lerp(neck[1], neck[2], (-c) ** 1.5);
  };
  const partOf = (p: Vector3): string => {
      if (Math.abs(p.x) > shoulder.x * 0.9 && limb(p) > body(p)) return p.x < 0 ? "right" : "left";
      return p.z >= middle(p.y) ? "front" : "back";
    },
    out: RawShape = { v: [], n: [], uv: [], j: [], w: [], t: [] },
    made = new Map<string, number>(),
    P = raw.v.map((v) => v3(v[0], v[1], v[2])),
    shares: Shares[] = P.map((p) => [...weigh(p).slice(0, 4), [0, 0], [0, 0], [0, 0], [0, 0]].slice(0, 4) as Shares);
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
        return needed(made.get(key), "missing vertex");
      }),
    );
  }
  const cut = clipped(
    clipped(out, (v) => Math.min(v[1] - low, edge(Math.atan2(v[0], v[2] - middle(v[1]))) - v[1])),
    (v) =>
      Math.abs(v[0]) < shoulder.x + Math.max(0, 118 - v[1])
        ? 1
        : arm - sleeves[v[0] < 0 ? 1 : 0].down(v3(v[0], v[1], v[2])),
  );
  return { shape: cut, edge, middle, radius: wide, sleeves };
};
export const onArm = (hers: boolean, sign: number): ((v: ArrayLike<number>) => number) => {
  const [a, b, c] = ["upperarm", "lowerarm", "hand"].map((n) => bone(hers, `${n}_${sign > 0 ? "l" : "r"}`)),
    one = a.distanceTo(b);
  return (v: ArrayLike<number>): number => {
    const p = v3(v[0], v[1], v[2]),
      z = b.clone().sub(a).normalize(),
      d = p.clone().sub(a).dot(z),
      z2 = c.clone().sub(b).normalize(),
      far = p.clone().sub(b).dot(z2);
    return d < one ? d : one + Math.max(0, far);
  };
};

export const softened = (m: RawShape, reach: number, where: (v: number[]) => boolean): RawShape => ({
  ...m,
  n: m.n.map((n, k) => {
    if (!where(m.v[k])) return n;
    const own = v3(n[0], n[1], n[2]),
      sum = own.clone().multiplyScalar(0.2),
      at = v3(m.v[k][0], m.v[k][1], m.v[k][2]);
    m.v.forEach((v, q) => {
      const d = (v[0] - at.x) ** 2 + (v[1] - at.y) ** 2 + (v[2] - at.z) ** 2;
      if (d < 9 * reach * reach) {
        const o = v3(m.n[q][0], m.n[q][1], m.n[q][2]),
          dot = o.dot(own);
        if (dot > 0) sum.addScaledVector(o, dot * Math.exp(-d / 2 / reach / reach));
      }
    });
    return sum.normalize().toArray();
  }),
});
