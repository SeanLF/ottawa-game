import { readFileSync, statSync, writeFileSync } from "node:fs";
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  type ColorRepresentation,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  Shape,
  Vector2,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { io, shellOf } from "../../src/life/people/gltf-source.ts";
import { looksOf, plainer } from "../../src/life/people/mesh-simplify.ts";
import { holes, smears, worst } from "../../src/life/people/silhouette-check.ts";
import { KIND } from "../../src/life/traffic/lamp-roles.ts";
import { type Extra, writer } from "./glb.ts";

const [rides, set = "machines"] = process.argv.slice(2);
const VERSION = 4;
const GEAR = {
  wheel: 1,
  linkLeft: 9,
  linkRight: 10,
  rollLeft: 11,
  rollRight: 12,
  brush: 13,
  blade: 14,
  chute: 15,
  churn: 16,
};
const write = writer(io, true),
  LIMIT: Record<string, [number, number]> = { near: [0.04, 0.001], far: [0.12, 0.005], ink: [0.35, 0.01] };
const STEEL = "#8d959a",
  BLACK = "#17191b",
  BLADE = "#e2a21c",
  SAFETY = "#ff5a12",
  SNOW = "#eef3f8",
  SALT = "#9a8d78";
interface Heap {
  at: number[];
  up: number[];
  tone: number[];
  part: number[];
  index: number[];
  parts: number[][];
  add: (g: BufferGeometry, colour: ColorRepresentation, kind: number, m?: Matrix4) => void;
  moving: (gear: number[], build: () => void) => void;
}
const heap = (): Heap => {
  const at: number[] = [],
    up: number[] = [],
    tone: number[] = [],
    part: number[] = [],
    index: number[] = [],
    rgb = new Color(),
    parts: number[][] = [];
  let now = 0;
  const add = (g: BufferGeometry, colour: ColorRepresentation, kind: number, m = new Matrix4()) => {
    const own = g.clone().applyMatrix4(m),
      P = own.attributes.position,
      N = own.attributes.normal,
      base = at.length / 3,
      n = P.count;
    rgb.set(colour);
    for (let k = 0; k < n; k += 1) {
      at.push(P.getX(k), P.getY(k), P.getZ(k));
      up.push(N.getX(k), N.getY(k), N.getZ(k));
      tone.push(...[rgb.r, rgb.g, rgb.b].map((v) => Math.round(v * 255)), kind);
      part.push(now);
    }
    for (let k = 0; k < (own.index?.count ?? n); k += 1) index.push(base + (own.index ? own.index.getX(k) : k));
  };
  const moving = (gear: number[], build: () => void) => {
    const was = now;
    parts.push(gear);
    now = parts.length;
    build();
    now = was;
  };
  return { at, up, tone, part, index, add, parts, moving };
};
const put = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, size: number | number[] = 1): Matrix4 =>
  new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
    typeof size === "number" ? new Vector3(size, size, size) : new Vector3(size[0], size[1], size[2]),
  );
let coarse = false;
const box = (x: number, y: number, z: number) => new BoxGeometry(x, y, z),
  soft = (x: number, y: number, z: number, r = 0.08, n = 3) =>
    coarse && r < 0.2 ? box(x, y, z) : new RoundedBoxGeometry(x, y, z, coarse ? 1 : n, r),
  rod = (r: number, long: number, sides = 8) =>
    new CylinderGeometry(r, r, long, coarse ? Math.min(sides, r > 0.15 ? 10 : 4) : sides);
const between = (a: number[], b: number[]) => {
  const p = new Vector3(a[0], a[1], a[2]),
    q = new Vector3(b[0], b[1], b[2]),
    way = q.clone().sub(p);
  return {
    long: way.length(),
    m: new Matrix4().compose(
      p.add(q).multiplyScalar(0.5),
      new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.normalize()),
      new Vector3(1, 1, 1),
    ),
  };
};
const bar = (h: Heap, a: number[], b: number[], r: number, colour: ColorRepresentation, kind = KIND.plain) => {
  const { long, m } = between(a, b);
  h.add(rod(r, long), colour, kind, m);
};
const across = (points: number[][], wide: number): BufferGeometry => {
  const s = new Shape();
  points.forEach(([z, y], k) => {
    if (k) s.lineTo(-z, y);
    else s.moveTo(-z, y);
  });
  return new ExtrudeGeometry(s, { depth: wide, bevelEnabled: false, curveSegments: 1 })
    .translate(0, 0, -wide / 2)
    .rotateY(Math.PI / 2);
};
const lump = (seed: number, detail = 1) => {
  const round = new IcosahedronGeometry(1, coarse ? 0 : detail);
  round.deleteAttribute("uv");
  round.deleteAttribute("normal");
  const g = mergeVertices(round),
    P = g.attributes.position;
  for (let k = 0; k < P.count; k += 1) {
    const [x, y, z] = [P.getX(k), P.getY(k), P.getZ(k)],
      f = 1 + 0.16 * Math.sin(x * 5.1 + seed) * Math.cos(z * 4.3 + seed * 2) + 0.1 * Math.sin(y * 7 + seed * 3);
    P.setXYZ(k, x * f, y * f, z * f);
  }
  g.computeVertexNormals();
  return g;
};
const wave = (wide: number, r0: number, r1: number, seed: number) => {
  const g = new CylinderGeometry(1, 1, 1, coarse ? 7 : 18, coarse ? 5 : 20).rotateZ(Math.PI / 2);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  const m = mergeVertices(g, 1e-3),
    P = m.attributes.position;
  for (let k = 0; k < P.count; k += 1) {
    const u = P.getX(k) + 0.5,
      y = P.getY(k),
      z = P.getZ(k),
      a = Math.atan2(z, y),
      out = Math.hypot(y, z),
      end = Math.sin(Math.PI * (0.04 + 0.92 * u)) ** 0.42,
      r =
        (r0 + (r1 - r0) * u) *
        end *
        (1 +
          0.13 * Math.sin(a * 2 + u * 19 + seed) +
          0.1 * Math.sin(a * 3 - u * 31 + seed * 2) +
          0.07 * Math.sin(a * 5 + u * 53));
    P.setXYZ(k, (u - 0.5) * wide + 0.03 * Math.sin(a * 3 + u * 40), Math.cos(a) * r * out, Math.sin(a) * r * out);
  }
  m.computeVertexNormals();
  return m;
};
const load = async (file: string) => {
  const { at, up, tone, part, index } = await shellOf(`${rides}/${file}.glb`),
    by = (list: ArrayLike<number>, size: number): number[][] =>
      Array.from({ length: list.length / size }, (_, k) => Array.from({ length: size }, (_, q) => list[k * size + q]));
  return { at: by(at, 3), up: by(up, 3), tone: by(tone, 4), part, index };
};
const islands = (at: number[][], index: number[]): number[] => {
  const key = (p: number[]) => p.map((v) => Math.round(v * 500)).join(),
    weld = new Map<string, number>(),
    of = at.map((p, k) => {
      const t = key(p),
        found = weld.get(t);
      if (found !== undefined) return found;
      weld.set(t, k);
      return k;
    }),
    up = at.map((_, k) => k),
    root = (k: number): number => {
      while (up[k] !== k) k = up[k] = up[up[k]];
      return k;
    };
  for (let k = 0; k < index.length; k += 3) for (const q of [1, 2]) up[root(of[index[k]])] = root(of[index[k + q]]);
  return of.map((k) => root(k));
};
const cab = async (h: Heap) => {
  const t = await load("truck-near"),
    own = islands(t.at, t.index),
    size = new Map<number, { low: number[]; high: number[] }>();
  own.forEach((o, k) => {
    const s = size.get(o) ?? { low: [9, 9, 9], high: [-9, -9, -9] };
    for (let q = 0; q < 3; q += 1) {
      s.low[q] = Math.min(s.low[q], t.at[k][q]);
      s.high[q] = Math.max(s.high[q], t.at[k][q]);
    }
    size.set(o, s);
  });
  const cargo = (k: number) => {
      const s = size.get(own[k]);
      if (!s) throw new Error("no island");
      return s.high[2] < 2.02 && s.high[1] > 1.3;
    },
    base = h.at.length / 3;
  t.at.forEach((p, k) => {
    h.at.push(...p);
    h.up.push(...t.up[k]);
    h.tone.push(...t.tone[k].map((v) => Math.round(v * 255)));
    h.part.push(t.part[k]);
  });
  for (let k = 0; k < t.index.length; k += 3)
    if (!cargo(t.index[k])) h.index.push(...[0, 1, 2].map((q) => base + t.index[k + q]));
};
const blade = (
  h: Heap,
  {
    wide,
    tall,
    turn,
    z,
    y = 0.08,
    flags = true,
  }: { wide: number; tall: number; turn: number; z: number; y?: number; flags?: boolean },
) => {
  const outer: number[][] = [],
    inner: number[][] = [],
    own = put(0, y, z, 0, turn, 0),
    r = tall * 0.72;
  for (let k = 0; k <= 7; k += 1) {
    const a = 2.42 + (k / 7) * 1.72;
    outer.push([Math.cos(a) * r + r * 0.62, Math.sin(a) * r + r * 0.86]);
    inner.push([Math.cos(a) * (r + 0.06) + r * 0.62, Math.sin(a) * (r + 0.06) + r * 0.86]);
  }
  const face = across([...outer, ...inner.reverse()], wide),
    add = (g: BufferGeometry, c: ColorRepresentation, m = new Matrix4(), kind = KIND.plain) =>
      h.add(g, c, kind, own.clone().multiply(m));
  add(face, BLADE);
  add(box(wide, 0.16, 0.05), BLACK, put(0, 0.05, 0.03, 0.35));
  for (let k = 0; k < 6; k += 1)
    add(
      across(
        [
          [-r * 0.36, 0.12],
          [-r * 0.44, r * 0.9],
          [-r * 0.1, r * 1.5],
          [-r * 0.62, r * 1.1],
          [-r * 0.66, r * 0.4],
        ],
        0.05,
      ),
      BLADE,
      put((k / 5 - 0.5) * (wide - 0.3), 0, 0),
    );
  add(rod(0.06, wide - 0.2), BLACK, put(0, r * 0.75, -r * 0.62, 0, 0, Math.PI / 2));
  if (flags)
    for (const s of [-1, 1]) {
      add(rod(0.018, 1.0, 5), SAFETY, put(s * (wide / 2 - 0.05), tall + 0.42, -0.08));
      add(box(0.16, 0.12, 0.02), SAFETY, put(s * (wide / 2 - 0.05), tall + 0.86, -0.08));
    }
  const deep = Math.min(1, tall) * 0.36,
    mid = new Vector3(0, deep * 0.72, deep * 0.62).applyMatrix4(own);
  h.moving([GEAR.churn, turn, mid.y, mid.z - mid.x * Math.tan(turn)], () =>
    add(wave(wide * 1.02, deep, deep * 0.55, 1.3), SNOW, put(0, deep * 0.72, deep * 0.62)),
  );
  for (let k = 0; k < 6; k += 1) {
    const r = deep * (0.16 + 0.1 * Math.sin(k * 2.3)),
      m = put((k / 5 - 0.5) * wide * 0.9, r * 0.8, deep * 1.75 + 0.06 * Math.sin(k * 3.1), k, k * 2, 0, [
        r * 1.3,
        r,
        r,
      ]),
      at = new Vector3().setFromMatrixPosition(own.clone().multiply(m));
    h.moving([GEAR.wheel, at.x, Math.max(0.1, at.y * 1.6), at.z], () => add(lump(k * 1.7), SNOW, m));
  }
  const end = new Vector3(-wide / 2, 0, 0).applyMatrix4(own);
  h.add(
    wave(deep * 6.4, deep * 0.25, deep * 0.85, 4.1),
    SNOW,
    KIND.plain,
    put(end.x - 0.02, deep * 0.34, end.z - deep * 2.7, 0, -Math.PI / 2, 0),
  );
};
const beacon = (h: Heap, lamps: number[][], x: number, y: number, z: number, r = 0.09) => {
  h.add(rod(r * 1.15, 0.05, 10), BLACK, KIND.plain, put(x, y, z));
  h.add(rod(r, 0.17, 10), "#ff8a00", KIND.beacon, put(x, y + 0.1, z));
  lamps.push([x, +(y + 0.1).toFixed(2), z]);
};
const chevrons = (h: Heap, x: number, y: number, z: number, wide: number, tall: number) => {
  h.add(box(wide, tall, 0.04), "#f2d21b", KIND.plain, put(x, y, z));
  const n = Math.max(2, Math.round(wide / 0.32));
  for (let k = 0; k < n; k += 1) {
    const s = Math.sign(k + 0.5 - n / 2),
      w = (wide / n) * 0.52,
      u = ((k + 0.5) / n) * wide - wide / 2,
      slant = s * tall * 0.35,
      shape = new Shape(
        [
          [u - w / 2 - slant, -tall / 2],
          [u + w / 2 - slant, -tall / 2],
          [u + w / 2 + slant, tall / 2],
          [u - w / 2 + slant, tall / 2],
        ].map(([a, b]) => new Vector2(Math.max(-wide / 2, Math.min(wide / 2, a)), b)),
      );
    h.add(
      new ExtrudeGeometry(shape, { depth: 0.01, bevelEnabled: false }).rotateY(Math.PI),
      "#c81f14",
      KIND.plain,
      put(x, y, z - 0.02),
    );
  }
};
const tracks = (
  h: Heap,
  { gauge, wide, long, tall, z }: { gauge: number; wide: number; long: number; tall: number; z: number },
) => {
  const r = tall / 2,
    half = long / 2 - r,
    n = 22,
    loop: number[][] = [];
  for (let k = 0; k < n; k += 1) {
    const a = (k / (n - 1)) * Math.PI - Math.PI / 2,
      up = k < n / 2;
    loop.push([half + Math.cos(a) * r, r + Math.sin(a) * r]);
    if (up && k === n / 2 - 1) continue;
  }
  const ring = [...loop, ...loop.map(([u, y]) => [-u, tall - y])];
  for (const s of [-1, 1]) {
    h.add(
      across(
        ring.map(([u, y]) => [u + z, y]),
        wide,
      ),
      "#1b1c1d",
      KIND.plain,
      put((s * gauge) / 2, 0.01, 0),
    );
    const round = 2 * half * 2 + 2 * Math.PI * r,
      lugs = coarse ? 15 : 30,
      side = s > 0 ? 0 : 1;
    for (let k = 0; k < lugs; k += 1) {
      let d = (k / lugs) * round,
        u: number,
        y: number,
        turn: number;
      const own = d;
      if (d < 2 * half) {
        u = -half + d;
        y = 0;
        turn = 0;
      } else if ((d -= 2 * half) < Math.PI * r) {
        const a = d / r;
        u = half + Math.sin(a) * r;
        y = r - Math.cos(a) * r;
        turn = -a;
      } else if ((d -= Math.PI * r) < 2 * half) {
        u = half - d;
        y = tall;
        turn = Math.PI;
      } else {
        const a = (d - 2 * half) / r;
        u = -half - Math.sin(a) * r;
        y = r + Math.cos(a) * r;
        turn = Math.PI - a;
      }
      const at = put((s * gauge) / 2, y + 0.01, u + z, turn);
      h.moving([[GEAR.linkLeft, GEAR.linkRight][side] + z, own, half, r], () => {
        h.add(box(wide + 0.03, 0.05, 0.07), k % 5 ? "#50565b" : "#dfe6ec", KIND.plain, at);
        if (!coarse) h.add(box(0.05, 0.07, 0.09), "#8d959a", KIND.plain, at);
      });
    }
    for (let k = 0; k < 4; k += 1) {
      const big = k % 3 === 0,
        R = big ? r * 0.74 : r * 0.5,
        y = big ? r : r * 0.58,
        w = z + (k / 3 - 0.5) * 2 * half;
      h.moving([[GEAR.rollLeft, GEAR.rollRight][side], y, w, big ? r : R], () => {
        h.add(
          rod(R, wide + 0.03, 24),
          big ? "#d9850f" : "#6a7277",
          KIND.plain,
          put((s * gauge) / 2, y, w, 0, 0, Math.PI / 2),
        );
        for (let q = 0; q < (big ? 3 : 2); q += 1)
          h.add(
            box(wide + 0.05, R * 1.7, R * 0.22),
            big ? "#5b3a0c" : "#2f3438",
            KIND.plain,
            put((s * gauge) / 2, y, w, (q * Math.PI) / (big ? 3 : 2)),
          );
        h.add(rod(R * 0.28, wide + 0.07, 8), "#cfd6da", KIND.plain, put((s * gauge) / 2, y, w, 0, 0, Math.PI / 2));
      });
    }
  }
};
const pane = (h: Heap, a: number[], b: number[], c: number[], d: number[]) => {
  const s = [a, b, c, d].map((p) => new Vector3(p[0], p[1], p[2])),
    mid = s.reduce((v, p) => v.add(p), new Vector3()).multiplyScalar(0.25),
    out = s[1].clone().sub(s[0]).cross(s[3].clone().sub(s[0])).normalize(),
    g = new BoxGeometry(1, 1, 0.02),
    P = g.attributes.position;
  for (let k = 0; k < P.count; k += 1) {
    const x = P.getX(k) > 0,
      y = P.getY(k) > 0,
      z = P.getZ(k),
      at = s[y ? (x ? 2 : 3) : x ? 1 : 0].clone().addScaledVector(out, z);
    P.setXYZ(k, at.x, at.y, at.z);
  }
  g.computeVertexNormals();
  h.add(g, "#1c2a33", KIND.glass);
  return mid;
};
const blower = (h: Heap) => {
  const red = "#ffffff",
    shut = (u: number): number[][] =>
      [
        [1.4, 0.04],
        [1.98, 0.05],
        [1.93, 0.34],
        [1.74, 0.62],
        [1.62, 0.7],
        [1.4, 0.7],
      ].map(([z, y]) => [z + u, y]);
  for (const s of [-1, 1]) {
    bar(h, [s * 0.3, 0.46, 1.0], [s * 0.34, 0.4, 1.42], 0.045, BLACK);
    h.add(across(shut(0), 0.035), red, KIND.paint, put(s * 0.72, 0, 0));
    h.add(box(0.1, 0.05, 0.4), BLACK, KIND.plain, put(s * 0.72, 0.035, 1.62));
  }
  h.add(box(1.44, 0.64, 0.04), "#3a3f43", KIND.plain, put(0, 0.37, 1.41));
  h.add(box(1.44, 0.035, 0.27), red, KIND.paint, put(0, 0.7, 1.5));
  h.add(box(1.44, 0.035, 0.16), red, KIND.paint, put(0, 0.655, 1.69, 0.72));
  h.add(box(1.44, 0.05, 0.08), STEEL, KIND.plain, put(0, 0.05, 1.97));
  const n = coarse ? 14 : 34;
  h.moving([GEAR.brush, 0, 0.33, 1.72], () => {
    h.add(rod(0.04, 1.38, 8), STEEL, KIND.plain, put(0, 0.33, 1.72, 0, 0, Math.PI / 2));
    for (let k = 0; k < n; k += 1) {
      const x = (k / (n - 1) - 0.5) * 1.3,
        a = Math.abs(x) * 9.5 + (x < 0 ? 0 : 0.4);
      h.add(
        box(1.5 / n, 0.15, 0.13),
        k % 4 ? "#c9ced2" : "#e2a21c",
        KIND.plain,
        put(x, 0.33 + Math.cos(a) * 0.19, 1.72 + Math.sin(a) * 0.19, a, 0, x < 0 ? 0.3 : -0.3),
      );
    }
  });
  h.add(rod(0.19, 0.24, 16), "#3a3f43", KIND.plain, put(0, 0.8, 1.5));
  h.moving([GEAR.chute, 0, 0, 1.5], () => {
    const way = [
      [0, 0.86],
      [0, 1.26],
      [-0.05, 1.42],
      [-0.17, 1.55],
      [-0.34, 1.62],
      [-0.5, 1.63],
    ];
    for (let k = 0; k + 1 < way.length; k += 1) {
      const { long, m } = between([way[k][0], way[k][1], 1.5], [way[k + 1][0], way[k + 1][1], 1.5]);
      h.add(rod(0.125 - k * 0.006, long + 0.05, 14), k ? red : BLACK, k ? KIND.paint : KIND.plain, m);
    }
    h.add(rod(0.09, 0.02, 12), BLACK, KIND.plain, put(-0.53, 1.63, 1.5, 0, 0, Math.PI / 2));
  });
  h.moving([GEAR.churn, 0, 0.1, 2.05], () => h.add(wave(1.42, 0.15, 0.15, 2.2), SNOW, KIND.plain, put(0, 0.1, 2.05)));
};
const pusher = (h: Heap) =>
  h.moving([GEAR.blade, 0.24, 0.46, 1.0], () => {
    for (const s of [-1, 1]) bar(h, [s * 0.3, 0.46, 1.0], [s * 0.26, 0.4, 1.56], 0.045, BLADE);
    blade(h, { wide: 1.52, tall: 0.66, turn: -0.4, z: 1.78, y: 0.04, flags: false });
  });
const crawler =
  (front: (h: Heap) => void) =>
  async (h: Heap, lamps: number[][]): Promise<void> => {
    const Y = "#ffffff";
    tracks(h, { gauge: 0.92, wide: 0.3, long: 2.25, tall: 0.62, z: -0.1 });
    h.add(soft(0.72, 0.36, 2.3, 0.06), BLACK, KIND.plain, put(0, 0.5, -0.1));
    h.add(soft(1.16, 0.5, 1.0, 0.09), Y, KIND.paint, put(0, 0.92, -0.62));
    h.add(soft(1.16, 0.34, 1.02, 0.08), Y, KIND.paint, put(0, 0.82, 0.42));
    h.add(soft(0.98, 0.5, 0.42, 0.07), Y, KIND.paint, put(0, 0.88, 1.02));
    for (let k = 0; k < 5; k += 1)
      for (const s of [-1, 1]) h.add(box(0.02, 0.03, 0.62), BLACK, KIND.plain, put(s * 0.585, 0.8 + k * 0.06, -0.62));
    const f = 0.9,
      b = -0.12,
      w = 0.55,
      top = 2.02,
      low = 0.98,
      tf = 0.72,
      tw = 0.5;
    pane(h, [-w, low, f], [w, low, f], [tw, top, tf], [-tw, top, tf]);
    pane(h, [w, low, b], [-w, low, b], [-tw, top, b], [tw, top, b]);
    pane(h, [w, low, f], [w, low, b], [tw, top, b], [tw, top, tf]);
    pane(h, [-w, low, b], [-w, low, f], [-tw, top, tf], [-tw, top, b]);
    for (const s of [-1, 1]) {
      bar(h, [s * w, low - 0.05, f], [s * tw, top, tf], 0.035, BLACK);
      bar(h, [s * w, low - 0.05, b], [s * tw, top, b], 0.035, BLACK);
      bar(h, [s * w * 1.0, low + 0.42, (f + b) / 2 + 0.1], [s * tw * 1.02, top, (tf + b) / 2 + 0.1], 0.022, BLACK);
      bar(h, [s * w, low, f], [s * w, low, b], 0.03, BLACK);
    }
    h.add(soft(1.14, 0.1, 1.02, 0.045), Y, KIND.paint, put(0, top + 0.05, 0.3));
    h.add(soft(0.34, 0.5, 0.24, 0.09), "#ff7a1a", KIND.plain, put(0, 1.24, 0.22));
    h.add(new IcosahedronGeometry(0.12, 2), "#c89a7c", KIND.plain, put(0, 1.62, 0.25));
    h.add(new IcosahedronGeometry(0.135, 2), "#20344f", KIND.plain, put(0, 1.67, 0.23, 0, 0, 0, [1, 0.8, 1]));
    for (const s of [-1, 1]) {
      bar(h, [s * 0.14, 1.34, 0.3], [s * 0.16, 1.18, 0.56], 0.045, "#ff7a1a");
      h.add(rod(0.06, 0.05, 12), "#fff3d8", KIND.lamp, put(s * 0.4, top - 0.02, tf + 0.1, Math.PI / 2));
      h.add(rod(0.065, 0.05, 12), "#fff3d8", KIND.lamp, put(s * 0.36, 1.0, 1.24, Math.PI / 2));
      h.add(box(0.12, 0.08, 0.03), "#c00b06", KIND.brake, put(s * 0.45, 1.02, -1.13));
      bar(h, [s * 0.56, 1.5, 0.82], [s * 0.76, 1.52, 0.9], 0.012, BLACK);
      h.add(box(0.03, 0.22, 0.13), BLACK, KIND.plain, put(s * 0.78, 1.5, 0.9));
    }
    h.add(
      new ExtrudeGeometry(
        new Shape(
          [
            [-0.22, 0],
            [0.22, 0],
            [0.5, 0.52],
            [-0.5, 0.52],
          ].map(([x, y]) => new Vector2(x, y)),
        ),
        { depth: 0.55, bevelEnabled: false },
      ).translate(0, 0, -0.275),
      "#d8dcdc",
      KIND.plain,
      put(0, 0.86, -1.42),
    );
    h.add(lump(3, 2), "#8a7a62", KIND.plain, put(0, 1.36, -1.42, 0, 0, 0, [0.42, 0.13, 0.24]));
    h.add(rod(0.2, 0.03, 12), STEEL, KIND.plain, put(0, 0.36, -1.5));
    h.add(rod(0.025, 0.5), BLACK, KIND.plain, put(0, 0.6, -1.5));
    chevrons(h, 0, 0.72, -1.72, 0.7, 0.2);
    h.add(rod(0.03, 0.62), BLACK, KIND.plain, put(0.42, 1.3, -0.95));
    beacon(h, lamps, 0, top + 0.13, 0.05, 0.075);
    front(h);
  };
type Build = (h: Heap, lamps: number[][]) => Promise<void>;
const SMALL: Record<string, Build> = {
  tractor: crawler(pusher),
  blower: crawler(blower),
  sweeper: async (h: Heap) => {
    const WOOD = ["#a8743f", "#b98549", "#96652f"],
      CREAM = "#f3ead6";
    h.add(soft(1.02, 0.24, 1.86, 0.1), "#4a4f45", KIND.plain, put(0, 0.3, -0.1));
    h.add(soft(1.1, 0.72, 1.78, 0.26, 5), "#ffffff", KIND.paint, put(0, 0.76, -0.12));
    h.add(soft(1.0, 0.5, 1.0, 0.24, 5), CREAM, KIND.plain, put(0, 1.22, -0.3));
    h.add(soft(0.86, 0.3, 0.05, 0.024), "#1c2a33", KIND.glass, put(0, 1.23, 0.2, -0.12));
    for (const s of [-1, 1]) h.add(soft(0.03, 0.26, 0.62, 0.014), "#1c2a33", KIND.glass, put(s * 0.5, 1.23, -0.32));
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k += 1)
        h.add(box(0.03, 0.09, 1.16), WOOD[k % 3], KIND.plain, put(s * 0.55, 0.58 + k * 0.1, -0.14));
      for (const z of [-0.72, 0.46])
        h.moving([GEAR.wheel, s * 0.46, 0.2, z], () => {
          h.add(rod(0.2, 0.14, 18), "#24272a", KIND.plain, put(s * 0.46, 0.2, z, 0, 0, Math.PI / 2));
          h.add(rod(0.12, 0.16, 12), CREAM, KIND.plain, put(s * 0.46, 0.2, z, 0, 0, Math.PI / 2));
          for (let q = 0; q < 2; q += 1)
            h.add(box(0.17, 0.22, 0.035), WOOD[1], KIND.plain, put(s * 0.46, 0.2, z, (q * Math.PI) / 2));
          for (let q = 0; q < 8; q += 1)
            h.add(
              box(0.15, 0.03, 0.05),
              "#3c4145",
              KIND.plain,
              put(
                s * 0.46,
                0.2 + Math.cos((q * Math.PI) / 4) * 0.2,
                z + Math.sin((q * Math.PI) / 4) * 0.2,
                (q * Math.PI) / 4,
              ),
            );
        });
      h.add(rod(0.05, 0.03, 14), "#fff0cc", KIND.lamp, put(s * 0.32, 0.86, 0.775, Math.PI / 2));
      h.add(soft(0.18, 0.05, 0.03, 0.012), "#c0301c", KIND.brake, put(s * 0.34, 0.86, -1.015));
    }
    h.add(soft(0.78, 0.035, 0.78, 0.015), "#22384f", KIND.glass, put(0, 1.485, -0.3));
    for (let k = 0; k < 3; k += 1) h.add(box(0.78, 0.008, 0.012), "#6f8796", KIND.plain, put(0, 1.507, -0.5 + k * 0.2));
    bar(h, [-0.4, 0.95, -0.9], [-0.4, 2.15, -0.98], 0.012, "#6d5133");
    const flag = new Shape(
      [
        [0, 0],
        [0.34, -0.1],
        [0, -0.22],
      ].map(([x, y]) => new Vector2(x, y)),
    );
    h.add(
      new ExtrudeGeometry(flag, { depth: 0.012, bevelEnabled: false }).rotateY(Math.PI / 2),
      "#e2723a",
      KIND.plain,
      put(-0.4, 2.14, -0.98),
    );
    const own = put(0, 0.27, 1.12, 0, -0.22, 0),
      sides = coarse ? 8 : 44,
      core = (r0: number, r1: number, w: number) => {
        const s = new Shape();
        for (let k = 0; k < sides; k += 1) {
          const a = (k / sides) * Math.PI * 2,
            r = k % 2 ? r0 : r1;
          if (k) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        return new ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2);
      };
    h.moving([GEAR.brush, -0.22, 0.27, 1.12], () => {
      for (let k = 0; k < 9; k += 1) {
        const x = (k / 8 - 0.5) * 1.12;
        h.add(
          core(0.235, 0.27, 0.135),
          k % 2 ? "#cf9a45" : "#b9713a",
          KIND.plain,
          own.clone().multiply(put(x, 0, 0, k * 0.4)),
        );
        for (let q = 0; q < 4; q += 1) {
          const a = (q * Math.PI) / 2 + k * 0.3;
          h.add(
            box(0.135, 0.05, 0.055),
            q % 2 ? "#f3ead6" : "#5a3517",
            KIND.plain,
            own.clone().multiply(put(x, Math.cos(a) * 0.255, Math.sin(a) * 0.255, a)),
          );
        }
      }
    });
    h.add(rod(0.05, 1.36, 8), "#4a4f45", KIND.plain, own.clone().multiply(put(0, 0, 0, 0, 0, Math.PI / 2)));
    const hood: number[][] = [];
    for (let k = 0; k <= 6; k += 1) {
      const a = 0.5 + (k / 6) * 1.9;
      hood.push([Math.cos(a) * 0.33, Math.sin(a) * 0.33]);
    }
    h.add(
      across([...hood, ...hood.map(([u, y]) => [u * 0.92, y * 0.92]).reverse()], 1.3),
      CREAM,
      KIND.plain,
      own.clone(),
    );
    for (const s of [-1, 1]) bar(h, [s * 0.36, 0.42, 0.7], [s * 0.5, 0.32, 1.1 - s * 0.1], 0.035, "#4a4f45");
    for (let k = 0; k < 6; k += 1)
      h.add(
        lump(k * 2.3),
        SNOW,
        KIND.plain,
        put((k / 5 - 0.5) * 1.1 + 0.05, 0.07, 1.46 + (k / 5 - 0.5) * 0.26, k, k * 2, 0, [
          0.15,
          0.09 + 0.03 * Math.sin(k * 2),
          0.13,
        ]),
      );
  },
};
const MACHINES: Record<string, Build> = {
  plough: async (h: Heap, lamps: number[][]) => {
    await cab(h);
    const from = -2.95,
      to = 1.55,
      long = to - from,
      mid = (from + to) / 2,
      hopper = (low: number, high: number, y0: number, y1: number, l: number) =>
        new ExtrudeGeometry(
          new Shape(
            [
              [-low, y0],
              [low, y0],
              [high, y1],
              [-high, y1],
            ].map(([x, y]) => new Vector2(x, y)),
          ),
          { depth: l, bevelEnabled: false },
        ).translate(0, 0, -l / 2);
    h.add(box(2.36, 0.12, long + 0.1), BLACK, KIND.plain, put(0, 1.12, mid));
    h.add(hopper(0.46, 1.16, 1.2, 2.55, long - 0.35), STEEL, KIND.plain, put(0, 0, mid));
    for (let k = 0; k < 7; k += 1)
      for (const s of [-1, 1]) {
        const z = from + 0.3 + (k / 6) * (long - 0.6);
        bar(h, [s * 0.52, 1.2, z], [s * 1.2, 2.5, z], 0.045, "#737b80");
        if (k % 2 === 0) bar(h, [s * 1.1, 1.18, z], [s * 1.17, 2.44, z], 0.035, "#737b80");
      }
    for (const s of [-1, 1]) h.add(box(0.12, 0.14, long - 0.3), "#6a7277", KIND.plain, put(s * 1.17, 2.56, mid));
    for (const z of [from + 0.2, to - 0.2]) h.add(box(2.4, 0.14, 0.12), "#6a7277", KIND.plain, put(0, 2.56, z));
    h.add(lump(4, 2), SALT, KIND.plain, put(0, 2.38, mid + 0.35, 0, 0.4, 0, [1.0, 0.36, 1.65]));
    h.add(box(0.62, 0.75, 0.4), "#5f676b", KIND.plain, put(0, 1.1, from - 0.2));
    h.add(rod(0.05, 0.5), BLACK, KIND.plain, put(0, 0.68, from - 0.38));
    h.add(rod(0.34, 0.05, 12), STEEL, KIND.plain, put(0, 0.46, from - 0.38));
    for (const s of [-1, 1]) {
      chevrons(h, s * 0.78, 1.62, from - 0.08, 0.7, 0.62);
      h.add(box(0.2, 0.12, 0.05), "#c00b06", KIND.brake, put(s * 1.02, 1.2, from - 0.08));
      h.add(box(0.5, 0.5, 0.02), BLACK, KIND.plain, put(s * 0.98, 0.52, from + 0.02));
      beacon(h, lamps, s * 1.02, 2.64, from + 0.2);
    }
    beacon(h, lamps, 0.62, 2.76, 2.75);
    beacon(h, lamps, -0.62, 2.76, 2.75);
    h.add(box(1.7, 0.42, 0.18), BLADE, KIND.plain, put(0, 0.62, 3.88));
    h.moving([GEAR.blade, 0.2, 0.42, 3.8], () => {
      for (const s of [-1, 1]) {
        bar(h, [s * 0.55, 0.42, 3.8], [s * 0.42, 0.45, 4.75 + s * 0.2], 0.07, BLADE);
        bar(h, [s * 0.3, 1.05, 3.9], [s * 0.16, 0.8, 4.5], 0.05, BLACK);
      }
      blade(h, { wide: 3.35, tall: 1.12, turn: -0.44, z: 5.0 });
    });
  },
};
const FONT: Record<string, string> = {
  S: "111100111001111",
  C: "111100100100111",
  H: "101101111101101",
  O: "111101101101111",
  L: "100100100100111",
  B: "110101110101110",
  U: "101101101101111",
  T: "111010010010010",
  P: "111101111100100",
};
const words = (h: Heap, text: string, colour: ColorRepresentation, unit: number, m: Matrix4) => {
  const wide = text.length * 4 - 1;
  [...text].forEach((c, k) => {
    for (let r = 0; r < 5; r += 1) {
      const row = (FONT[c] ?? "").slice(r * 3, r * 3 + 3);
      for (const run of row.matchAll(/1+/g))
        h.add(
          box(run[0].length * unit, unit, 0.012),
          colour,
          KIND.plain,
          m.clone().multiply(put((k * 4 + run.index + run[0].length / 2 - wide / 2) * unit, (2 - r) * unit, 0)),
        );
    }
  });
};
const SCHOOL: Record<string, Build> = {
  schoolbus: async (h: Heap) => {
    const Y = "#f2a100",
      DARK = "#1c1f21",
      GLASS = "#1c2a33",
      w = 1.16,
      back = -4.55,
      dash = 2.72,
      nose = 4.35,
      floor = 0.72,
      sill = 1.72,
      eave = 2.62,
      r = 0.48;
    h.add(
      soft(w * 2, eave - floor + 0.12, dash - back, 0.1),
      Y,
      KIND.plain,
      put(0, (floor + eave) / 2 + 0.04, (dash + back) / 2),
    );
    const roof: Vector2[] = [];
    for (let k = 0; k <= 10; k += 1) {
      const a = (k / 10) * Math.PI;
      roof.push(new Vector2(Math.cos(a) * (w - 0.02), eave + Math.sin(a) * 0.36));
    }
    h.add(
      new ExtrudeGeometry(new Shape(roof), {
        depth: dash - back - 0.1,
        bevelEnabled: true,
        bevelSize: 0.03,
        bevelThickness: 0.05,
        bevelSegments: 1,
      }).translate(0, 0, back + 0.05),
      "#f7f3e6",
      KIND.plain,
    );
    h.add(
      across(
        [
          [dash - 0.1, 0.7],
          [nose - 0.12, 0.7],
          [nose, 0.95],
          [nose - 0.04, 1.42],
          [nose - 0.3, 1.6],
          [dash - 0.1, 1.74],
        ],
        1.78,
      ),
      Y,
      KIND.plain,
    );
    for (const s of [-1, 1]) {
      h.add(soft(0.42, 0.34, 1.24, 0.14, 4), Y, KIND.plain, put(s * 0.92, 1.12, 3.55));
      h.add(box(0.44, 0.2, 0.1), DARK, KIND.plain, put(s * 0.92, 0.6, 2.9));
    }
    h.add(box(1.02, 0.52, 0.05), DARK, KIND.plain, put(0, 1.12, nose - 0.02));
    for (let k = 0; k < 5; k += 1)
      h.add(box(0.96, 0.03, 0.03), "#a9b0b4", KIND.plain, put(0, 0.92 + k * 0.1, nose + 0.01));
    for (const s of [-1, 1]) {
      h.add(rod(0.12, 0.06, 16), "#fff3d8", KIND.lamp, put(s * 0.74, 1.18, nose - 0.02, Math.PI / 2));
      h.add(rod(0.07, 0.05, 12), "#ff9a1a", KIND.lamp, put(s * 0.95, 1.18, nose - 0.14, Math.PI / 2));
      h.add(rod(0.09, 0.05, 14), "#c00b06", KIND.brake, put(s * 0.92, 1.42, back - 0.02, Math.PI / 2));
      h.add(rod(0.07, 0.05, 12), "#ff9a1a", KIND.plain, put(s * 0.92, 1.18, back - 0.02, Math.PI / 2));
    }
    h.add(box(2.3, 0.24, 0.14), DARK, KIND.plain, put(0, 0.62, nose + 0.06));
    h.add(box(2.34, 0.26, 0.14), DARK, KIND.plain, put(0, 0.62, back - 0.1));
    h.add(box(1.0, 0.2, dash - back - 0.4), DARK, KIND.plain, put(0, 0.58, (dash + back) / 2));
    pane(h, [-0.98, 1.76, dash + 0.03], [-0.03, 1.76, dash + 0.05], [-0.03, 2.5, dash + 0.02], [-0.94, 2.5, dash]);
    pane(h, [0.03, 1.76, dash + 0.05], [0.98, 1.76, dash + 0.03], [0.94, 2.5, dash], [0.03, 2.5, dash + 0.02]);
    h.add(box(2.1, 0.86, 0.03), DARK, KIND.plain, put(0, 2.13, dash - 0.005));
    const n = 9,
      from = back + 0.3,
      step = (dash - 0.98 - from) / n;
    for (const s of [-1, 1]) {
      h.add(
        box(0.02, eave - sill - 0.06, step * n + 0.06),
        DARK,
        KIND.plain,
        put(s * (w + 0.004), (sill + eave) / 2, from + (step * n) / 2),
      );
      for (let k = 0; k < n; k += 1) {
        const z = from + step * (k + 0.5);
        h.add(box(0.02, eave - sill - 0.2, step - 0.1), GLASS, KIND.glass, put(s * (w + 0.014), (sill + eave) / 2, z));
        h.add(box(0.03, 0.025, step - 0.08), "#a9b0b4", KIND.plain, put(s * (w + 0.018), (sill + eave) / 2 + 0.08, z));
      }
      for (const y of [0.86, 1.2, 1.62])
        h.add(box(0.03, 0.06, dash - back - 1.0), DARK, KIND.plain, put(s * (w + 0.012), y, (dash + back) / 2 - 0.45));
      h.add(rod(0.03, 0.5), DARK, KIND.plain, put(s * 1.0, 1.85, nose - 0.55, 0.3, 0, s * 0.5));
      h.add(soft(0.22, 0.34, 0.08, 0.03), DARK, KIND.plain, put(s * 1.16, 2.05, nose - 0.62));
      h.add(box(0.05, 0.42, 0.05), DARK, KIND.plain, put(s * 1.2, 2.2, dash - 0.1));
      h.add(soft(0.12, 0.42, 0.24, 0.04), DARK, KIND.plain, put(s * 1.28, 2.2, dash + 0.04));
      for (const z of [3.42, -2.55]) {
        h.add(rod(r + 0.12, 0.05, 22), DARK, KIND.plain, put(s * (w - 0.015), r, z, 0, 0, Math.PI / 2));
        h.moving([z > 0 ? 2 : GEAR.wheel, s * (w - 0.16), r, z], () => {
          h.add(rod(r, 0.3, 22), "#202326", KIND.plain, put(s * (w - 0.14), r, z, 0, 0, Math.PI / 2));
          h.add(rod(r * 0.56, 0.32, 14), "#c9ced2", KIND.plain, put(s * (w - 0.14), r, z, 0, 0, Math.PI / 2));
          for (let k = 0; k < 6; k += 1) {
            const a = (k * Math.PI) / 3;
            h.add(
              rod(0.035, 0.34, 6),
              "#6a7277",
              KIND.plain,
              put(s * (w - 0.14), r + Math.cos(a) * r * 0.34, z + Math.sin(a) * r * 0.34, 0, 0, Math.PI / 2),
            );
          }
        });
      }
    }
    h.add(box(0.03, 1.72, 0.72), DARK, KIND.plain, put(-w - 0.006, 1.62, dash - 0.52));
    for (const z of [-0.17, 0.17])
      h.add(box(0.03, 1.44, 0.27), GLASS, KIND.glass, put(-w - 0.016, 1.68, dash - 0.52 + z));
    h.add(box(0.03, 0.8, 0.62), DARK, KIND.plain, put(w + 0.006, 2.16, dash - 0.52));
    h.add(box(0.03, 0.66, 0.5), GLASS, KIND.glass, put(w + 0.016, 2.16, dash - 0.52));
    h.add(
      new CylinderGeometry(0.25, 0.25, 0.03, 8),
      "#c4120c",
      KIND.plain,
      put(w + 0.06, 1.42, dash - 1.05, 0, Math.PI / 8, Math.PI / 2),
    );
    words(h, "STOP", "#ffffff", 0.026, put(w + 0.084, 1.42, dash - 1.05, 0, Math.PI / 2, 0));
    h.add(box(0.95, 1.72, 0.03), "#e59800", KIND.plain, put(0, 1.66, back - 0.015));
    h.add(box(0.8, 0.62, 0.03), GLASS, KIND.glass, put(0, 2.12, back - 0.03));
    for (const s of [-1, 1]) h.add(box(0.42, 0.56, 0.03), GLASS, KIND.glass, put(s * 0.78, 2.14, back - 0.02));
    h.add(box(0.05, 0.05, 0.05), DARK, KIND.plain, put(0.34, 1.6, back - 0.05));
    for (const [z, turn] of [
      [dash - 0.02, 0],
      [back + 0.02, Math.PI],
    ]) {
      const f = turn ? -1 : 1;
      h.add(soft(1.5, 0.3, 0.14, 0.05), Y, KIND.plain, put(0, eave + 0.2, z));
      words(h, "SCHOOL BUS", "#101214", 0.034, put(0, eave + 0.2, z + f * 0.078, 0, turn, 0));
      for (const s of [-1, 1]) {
        h.add(box(0.36, 0.2, 0.1), DARK, KIND.plain, put(s * 0.96, eave + 0.1, z));
        h.add(rod(0.07, 0.04, 12), "#c4120c", KIND.plain, put(s * 1.05, eave + 0.1, z + f * 0.06, Math.PI / 2));
        h.add(rod(0.07, 0.04, 12), "#ff9a1a", KIND.plain, put(s * 0.87, eave + 0.1, z + f * 0.06, Math.PI / 2));
      }
    }
  },
};
const LIVES: Record<string, { belts: number }> = {
    tractor: { belts: 0.92 },
    blower: { belts: 0.92 },
  },
  VERSIONS: Record<string, number> = { small: VERSION, machines: VERSION, school: 1 },
  index: { id: string; wheels: number[][] }[] = JSON.parse(readFileSync(`${rides}/index.json`, "utf8")),
  truck = index.find((v) => v.id === "truck");
if (!truck) throw new Error("no truck in the index");
const { wheels } = truck,
  rows: {
    id: string;
    file: string;
    paints: boolean;
    long: number;
    wide: number;
    tall: number;
    front: number;
    rear: number;
    lamps: number[][];
    belts?: number;
    parts: number[][];
    farParts?: number[][];
  }[] = [];
let sound = true;
const small = set !== "machines",
  sets: Record<string, Record<string, Build>> = { small: SMALL, machines: MACHINES, school: SCHOOL },
  version = VERSIONS[set];
const cast = async (build: Build) => {
  const h = heap(),
    lamps: number[][] = [];
  if (!small) h.parts.push(...wheels.map(([x, y, z]) => [z > 0 ? 2 : 1, x, y, z]));
  await build(h, lamps);
  const at = new Float32Array(h.at),
    up = new Float32Array(h.up),
    index = new Uint32Array(h.index),
    low = [1e9, 1e9, 1e9],
    high = [-1e9, -1e9, -1e9],
    attr = looksOf(up, h.tone),
    extra: Extra = {
      COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(h.tone), true],
      _PART: ["SCALAR", 1, Uint8Array, new Uint8Array(h.part), false],
    },
    truth = { at, index, tone: h.tone.map((v) => v / 255) };
  for (const k of new Set(h.index))
    for (let q = 0; q < 3; q += 1) {
      low[q] = Math.min(low[q], at[k * 3 + q]);
      high[q] = Math.max(high[q], at[k * 3 + q]);
    }
  const save = async (path: string, level: string, goal: number, error: number): Promise<string> => {
    const count = await write(path, at, up, extra, plainer(index, at, h.tone, attr, goal, error)),
      [slack, most] = LIMIT[level],
      made = await shellOf(path),
      bad = worst(holes(truth, made, slack)),
      ink = worst(smears(truth, made, LIMIT.ink[0]));
    if (bad > most || ink > LIMIT.ink[1]) sound = false;
    return `${level} ${count} tris ${(statSync(path).size / 1e3).toFixed(0)} KB, holes ${(bad * 100).toFixed(2)}%, wrong colour ${(ink * 100).toFixed(2)}%`;
  };
  return { low, high, lamps, parts: h.parts.map((p) => p.map((v) => +v.toFixed(4))), raw: index.length / 3, save };
};
for (const [id, build] of Object.entries(sets[set])) {
  const fine = await cast(build),
    { low, high, lamps, parts } = fine,
    told: string[] = [];
  coarse = small;
  const rough = small ? await cast(build) : fine;
  coarse = false;
  const grades: [string, number, number][] = small
    ? [
        ["near", 12000, 0.004],
        ["far", 2600, 0.05],
      ]
    : [
        ["near", 12000, 0.004],
        ["far", 4200, 0.12],
      ];
  for (const [level, goal, error] of grades)
    told.push(
      await (level === "near" ? fine : rough).save(`${rides}/${id}-${version}-${level}.glb`, level, goal, error),
    );
  if (small && rough.parts.length > 255) throw new Error(`${id}: too many moving parts`);
  rows.push({
    id,
    file: `${id}-${version}`,
    paints: set !== "school",
    long: +(high[2] - low[2]).toFixed(2),
    wide: +(high[0] - low[0]).toFixed(2),
    tall: +(high[1] - low[1]).toFixed(2),
    front: +high[2].toFixed(2),
    rear: +low[2].toFixed(2),
    lamps,
    ...LIVES[id],
    parts,
    ...(small ? { farParts: rough.parts } : {}),
  });
  console.log(id, fine.raw, "tris raw;", told.join("; "));
}
if (!sound) process.exitCode = 1;
writeFileSync(`${rides}/${set}-${version}.json`, JSON.stringify(rows));
