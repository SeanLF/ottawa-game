import * as THREE from "three";
import { type Box, boxOf, KERB, type Reach, WATER } from "./grove";
import type { Island } from "./islands";
import type { Ceiling } from "./lamps";
import { on, type Plate, type Point, type Segment, type Story } from "./plan";
import type { Leaf, Sort } from "./plants";
import type { Shell, Spot, Tint } from "./shell";
import type { Hall } from "./style";

type Shells = Record<"wood" | "wall" | "sky" | "lamp" | "water", Shell>;
const BASE = 0.7,
  RISE = 0.24,
  RIB = 2.9,
  BITS = 12,
  LINES = 5,
  NONE: [number, number][] = [
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
  ];
const CLOTH: Tint[] = [
  [0.72, 0.3, 0.16],
  [0.8, 0.54, 0.2],
  [0.18, 0.42, 0.4],
  [0.86, 0.76, 0.58],
  [0.42, 0.2, 0.3],
];
const bright = (t: Tint, k: number): Tint => [t[0] * k, t[1] * k, t[2] * k];
const vault = (b: Box, ceiling: number) => {
  const {
      mid,
      along: [ux, uy],
      long,
      span,
    } = b,
    rise = Math.min(5, span * RISE),
    at = (a: number, c: number): Point => [mid[0] + ux * a - uy * c, mid[1] + uy * a + ux * c],
    high = (c: number) => ceiling + BASE + rise * Math.max(0, 1 - ((2 * c) / span) ** 2);
  return { at, high, long, span, over: (x: number, y: number) => high((y - mid[1]) * ux - (x - mid[0]) * uy) };
};
/** A glass roof on curved timber ribs over an opening, with cloth between some of the ribs. */
export const roof = ({ outer }: Plate, ceiling: number, hall: Hall, { wood, sky, wall }: Shells): void => {
  const h: Plate = { outer, holes: [] };
  const v = vault(boxOf(h.outer), ceiling),
    half = v.span / 2,
    ribs = Math.max(2, Math.round(v.long / RIB)),
    c = (k: number) => -half + (v.span * k) / BITS,
    spot = (a: number, k: number, more = 0): Spot => [...v.at(a, c(k)), v.high(c(k)) + more];
  for (let k = 0; k < BITS; k += 1)
    sky.quad(
      [
        spot(-v.long / 2, k, 0.5),
        spot(v.long / 2, k, 0.5),
        spot(v.long / 2, k + 1, 0.5),
        spot(-v.long / 2, k + 1, 0.5),
      ],
      [
        [0, k / BITS],
        [v.long / 9, k / BITS],
        [v.long / 9, (k + 1) / BITS],
        [0, (k + 1) / BITS],
      ],
      [1, 1, 1],
    );
  for (let r = 0; r <= ribs; r += 1) {
    const a = -v.long / 2 + (v.long * r) / ribs;
    for (let k = 0; k < BITS; k += 1) {
      const [p, q] = [spot(a, k), spot(a, k + 1)];
      if (on([h], p[0], p[1]) || on([h], q[0], q[1]))
        wood.box([p[0], p[1], q[0], q[1]], p[2], p[2] + 0.46, 0.2, hall.wood, 0, 1, q[2] - p[2]);
    }
    if (r % 2 && r < ribs) {
      const wide = v.long / ribs - 0.5,
        tone = CLOTH[((r - 1) / 2) % CLOTH.length],
        from = Math.round(BITS * 0.17),
        to = BITS - from;
      for (let k = from; k < to; k += 1) {
        const sag = (q: number) => -0.35 - 0.9 * Math.sin(((q - from) / (to - from)) * Math.PI * 3) ** 2,
          p = [
            spot(a + 0.25, k, sag(k)),
            spot(a + 0.25 + wide, k, sag(k)),
            spot(a + 0.25 + wide, k + 1, sag(k + 1)),
            spot(a + 0.25, k + 1, sag(k + 1)),
          ] as [Spot, Spot, Spot, Spot];
        if (p.every(([x, y]) => on([h], x, y))) wall.quad(p, NONE, tone);
      }
    }
  }
  for (let l = 1; l < LINES; l += 1) {
    const k = (BITS * l) / LINES,
      a = v.at(-v.long / 2, -half + (v.span * k) / BITS),
      b = v.at(v.long / 2, -half + (v.span * k) / BITS),
      z = v.high(-half + (v.span * k) / BITS) + 0.3;
    for (let u = 0; u < 1; u += 1 / ribs) {
      const p: Point = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u],
        q: Point = [a[0] + (b[0] - a[0]) * (u + 1 / ribs), a[1] + (b[1] - a[1]) * (u + 1 / ribs)];
      if (on([h], ...p) || on([h], ...q)) wood.box([...p, ...q], z, z + 0.14, 0.1, bright(hall.wood, 1.15));
    }
  }
  h.outer.forEach((p, k) => {
    const q = h.outer[(k + 1) % h.outer.length],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]),
      n = Math.max(1, Math.ceil(l / 1.4));
    wall.wall([...p, ...q], ceiling, ceiling + BASE, bright(hall.wall, 0.9), false);
    for (let i = 0; i < n; i += 1) {
      const to = (u: number): Point => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u],
        a = to(i / n),
        b = to((i + 1) / n),
        ha = v.over(...a) + 0.5,
        hb = v.over(...b) + 0.5,
        low = ceiling + BASE;
      if (Math.max(ha, hb) < low + 0.7) {
        wall.quad(
          [
            [...a, low],
            [...b, low],
            [...b, hb],
            [...a, ha],
          ],
          NONE,
          hall.wall,
        );
        continue;
      }
      sky.quad(
        [
          [...a, low],
          [...b, low],
          [...b, hb],
          [...a, ha],
        ],
        [
          [0, 0],
          [0.15, 0],
          [0.15, 0.4],
          [0, 0.4],
        ],
        [0.92, 0.95, 1],
      );
      if (i) wood.box([a[0] - 0.05, a[1], a[0] + 0.05, a[1]], low, ha, 0.1, hall.wood);
    }
    wood.box([...p, ...q], ceiling - 0.28, ceiling + 0.02, 0.16, hall.wood);
  });
};
/** Timber planters along the edge of a floor instead of a handrail. Returns the plants in them. */
export const parapet = (s: Story, hall: Hall, { wood, wall }: Shells): Leaf[] => {
  const out: Leaf[] = [];
  let number = 0;
  for (const [ax, ay, bx, by] of s.rails) {
    const l = Math.hypot(bx - ax, by - ay);
    if (l < 0.05) continue;
    const ux = (bx - ax) / l,
      uy = (by - ay) / l,
      side = on(s.plates, (ax + bx) / 2 - uy * 0.4, (ay + by) / 2 + ux * 0.4) ? 1 : -1,
      n: Point = [-uy * side, ux * side],
      line: Segment = [ax + n[0] * 0.14, ay + n[1] * 0.14, bx + n[0] * 0.14, by + n[1] * 0.14];
    for (const [z, high] of [
      [0, 0.3],
      [0.32, 0.3],
      [0.64, 0.14],
    ])
      wood.box(line, s.floor + z, s.floor + z + high, z > 0.6 ? 0.52 : 0.44, bright(hall.rail, z > 0.6 ? 1.3 : 1));
    wall.box(line, s.floor + 0.76, s.floor + 0.785, 0.34, [0.09, 0.06, 0.04]);
    for (let d = 0.2; d < l; d += 0.42) {
      const k = number,
        x = line[0] + ux * d,
        y = line[1] + uy * d;
      number += 1;
      out.push({
        x,
        y,
        z: s.floor + 0.74,
        turn: k * 2.4,
        size: 0.8 + ((k * 7) % 5) * 0.09,
        sort: k % 9 === 4 ? "pink" : k % 4 === 1 ? "sedge" : "fern",
      });
      if (k % 5 !== 3)
        out.push({
          x: x - n[0] * 0.26,
          y: y - n[1] * 0.26,
          z: s.floor + 0.8,
          turn: Math.atan2(-n[1], -n[0]),
          size: 0.55 + ((k * 3) % 7) * 0.13,
          sort: "vine",
        });
    }
  }
  return out;
};
/** The stream: a low timber edge to sit on, moving water, leaves along the water. */
export const stream = (all: readonly Reach[], z: number, hall: Hall, { wood, water, wall }: Shells): Leaf[] => {
  const leaves: Leaf[] = [];
  let run = 0;
  for (const { line } of all) {
    const side = line.map((p, k): Point => {
        const a = line[Math.max(0, k - 1)],
          b = line[Math.min(line.length - 1, k + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      }),
      last = line.length - 1,
      wide = (k: number) => WATER * (0.72 + 0.28 * Math.sin(k * 0.9 + z)) * (k === 0 || k === last ? 0.7 : 1);
    const at = (k: number, off: number, h: number): Spot => [
        line[k][0] + side[k][0] * off,
        line[k][1] + side[k][1] * off,
        z + h,
      ],
      full = WATER + KERB;
    for (let k = 0; k < last; k += 1) {
      water.quad(
        [at(k, -wide(k), 0.27), at(k + 1, -wide(k + 1), 0.27), at(k + 1, wide(k + 1), 0.27), at(k, wide(k), 0.27)],
        [
          [run, 0],
          [run + 0.5, 0],
          [run + 0.5, 1],
          [run, 1],
        ],
        [1, 1, 1],
      );
      run += 0.5;
      for (const e of [-1, 1]) {
        const inner = (q: number, h: number) => at(q, e * wide(q), h),
          outer = (q: number, h: number) => at(q, e * full, h),
          order = <T>(q: T[]) => (e > 0 ? q : [...q].reverse()) as [T, T, T, T];
        wood.quad(
          order([inner(k, 0.34), inner(k + 1, 0.34), outer(k + 1, 0.34), outer(k, 0.34)]),
          [
            [run, 0],
            [run + 0.5, 0],
            [run + 0.5, 0.3],
            [run, 0.3],
          ],
          bright(hall.wood, 1.25),
        );
        wood.quad(
          order([outer(k, 0.34), outer(k + 1, 0.34), outer(k + 1, 0), outer(k, 0)]),
          [
            [run, 0],
            [run + 0.5, 0],
            [run + 0.5, 0.3],
            [run, 0.3],
          ],
          bright(hall.wood, 0.75),
        );
        wall.quad(
          order([inner(k, 0.16), inner(k + 1, 0.16), inner(k + 1, 0.34), inner(k, 0.34)]),
          NONE,
          [0.16, 0.13, 0.09],
        );
        if (k % 4 === (e > 0 ? 0 : 2)) {
          const [x, y] = at(k, e * (wide(k) + 0.04), 0);
          leaves.push({
            x,
            y,
            z: z + 0.24,
            turn: k * 2.1,
            size: 0.5 + ((k * 5) % 7) * 0.06,
            sort: k % 3 ? "sedge" : "fern",
          });
        }
      }
    }
    for (const k of [0, last])
      wood.box(
        [...(at(k, -full, 0).slice(0, 2) as Point), ...(at(k, full, 0).slice(0, 2) as Point)],
        z,
        z + 0.36,
        0.26,
        bright(hall.wood, 1.1),
      );
  }
  return leaves;
};
/** A bed of plants with a timber edge to sit on, where the floor was empty. */
export const carpet = (i: Island, hall: Hall, { wood, wall }: Shells): Leaf[] => {
  const out: Leaf[] = [],
    n = 28,
    edge = (k: number, off: number, h: number): Spot => {
      const a = (k / n) * Math.PI * 2,
        r = (i.r + off) * (1 + 0.05 * Math.sin(a * 3 + i.number));
      return [i.x + Math.cos(a) * r, i.y + Math.sin(a) * r, i.z + h];
    },
    blossom: Sort[] = i.number % 2 ? ["pink", "fern"] : ["daisy", "sedge"];
  for (let k = 0; k < n; k += 1) {
    wood.quad(
      [edge(k, 0, 0.44), edge(k + 1, 0, 0.44), edge(k + 1, -0.46, 0.44), edge(k, -0.46, 0.44)],
      [
        [k * 0.5, 0],
        [k * 0.5 + 0.5, 0],
        [k * 0.5 + 0.5, 0.4],
        [k * 0.5, 0.4],
      ],
      bright(hall.wood, 1.45),
    );
    wood.quad(
      [edge(k, -0.05, 0), edge(k + 1, -0.05, 0), edge(k + 1, 0, 0.44), edge(k, 0, 0.44)],
      [
        [k * 0.5, 0],
        [k * 0.5 + 0.5, 0],
        [k * 0.5 + 0.5, 0.4],
        [k * 0.5, 0.4],
      ],
      bright(hall.wood, 0.9),
    );
    wall.quad(
      [edge(k, -0.46, 0.4), edge(k + 1, -0.46, 0.4), [i.x, i.y, i.z + 0.42], [i.x, i.y, i.z + 0.42]],
      NONE,
      [0.1, 0.065, 0.04],
    );
  }
  for (let k = 0; k < 62; k += 1) {
    const a = k * 2.39996,
      r = (i.r - 0.62) * Math.sqrt((k + 0.5) / 62);
    if (r > 0.3)
      out.push({
        x: i.x + Math.cos(a) * r,
        y: i.y + Math.sin(a) * r,
        z: i.z + 0.4,
        turn: k * 1.9,
        size: 0.9 + ((k * 7) % 5) * 0.1,
        sort: blossom[(k * 5) % 7 < 4 ? 0 : 1],
      });
  }
  return out;
};
/** Round rugs, so that a place on the open floor reads as a room. */
export const rug = (i: Island, { wall }: Shells): void => {
  const disc = (x: number, y: number, r: number, h: number, tone: Tint) => {
    for (let k = 0; k < 24; k += 1) {
      const [a, b] = [(k / 24) * Math.PI * 2, ((k + 1) / 24) * Math.PI * 2],
        z = i.z + h;
      wall.quad(
        [
          [x, y, z],
          [x + Math.cos(a) * r, y + Math.sin(a) * r, z],
          [x + Math.cos(b) * r, y + Math.sin(b) * r, z],
          [x, y, z],
        ],
        NONE,
        tone,
      );
    }
  };
  if (i.kind === "music") {
    disc(i.x, i.y, 2.2, 0.008, CLOTH[4]);
    disc(i.x, i.y, 1.95, 0.011, CLOTH[0]);
    disc(i.x, i.y, 1.2, 0.014, CLOTH[3]);
  }
  if (i.kind === "play") {
    disc(i.x, i.y, i.r, 0.008, [0.36, 0.5, 0.26]);
    for (let k = 0; k < 7; k += 1) {
      const a = k * 0.9 + 0.5,
        r = i.r - 0.7 - (k % 2) * 0.5;
      disc(i.x + Math.cos(a) * r, i.y + Math.sin(a) * r, 0.42 - (k % 3) * 0.07, 0.011, CLOTH[k % CLOTH.length]);
    }
  }
  if (i.kind === "tables") disc(i.x, i.y, i.r, 0.008, [0.6, 0.42, 0.28]);
};
/** Paper lanterns under the ceiling of the halls. */
export const lanterns = (
  above: Ceiling | undefined,
  ceiling: number,
  hall: Hall,
  { wood }: Shells,
): THREE.InstancedMesh | null => {
  const at = above?.lamps ?? [],
    m = new THREE.Matrix4();
  if (!at.length) return null;
  const mesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 12, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(...bright(hall.lamp, 1.7)) }),
    at.length,
  );
  at.forEach(([x, y], k) => {
    const r = 0.17 + (k % 3) * 0.05,
      drop = 0.42 + (k % 4) * 0.13;
    mesh.setMatrixAt(k, m.makeScale(r, r * 0.86, r).setPosition(x, ceiling - drop - r, -y));
    wood.box([x - 0.008, y, x + 0.008, y], ceiling - drop, ceiling, 0.016, [0.12, 0.08, 0.05]);
  });
  mesh.frustumCulled = false;
  return mesh;
};
/** A striped canvas over a shop front. */
export const awning = (a: Segment, n: Point, z: number, tone: Tint, { wall, wood }: Shells): void => {
  const l = Math.hypot(a[2] - a[0], a[3] - a[1]),
    many = Math.max(1, Math.round(l / 0.45)),
    at = (u: number, off: number, h: number): Spot => [
      a[0] + (a[2] - a[0]) * u + n[0] * off,
      a[1] + (a[3] - a[1]) * u + n[1] * off,
      z + h,
    ];
  if (l < 1.2) return;
  for (let k = 0; k < many; k += 1) {
    const [u, w] = [k / many, (k + 1) / many],
      c: Tint = k % 2 ? [0.84, 0.74, 0.56] : bright(tone, 1.25);
    wall.quad([at(u, 0.2, 0.03), at(w, 0.2, 0.03), at(w, 1.05, -0.24), at(u, 1.05, -0.24)], NONE, c);
    wall.quad([at(u, 1.05, -0.24), at(w, 1.05, -0.24), at(w, 1.06, -0.42), at(u, 1.06, -0.42)], NONE, bright(c, 0.85));
  }
  const [p, q] = [at(0, 1.04, 0), at(1, 1.04, 0)];
  wood.box([p[0], p[1], q[0], q[1]], z - 0.27, z - 0.23, 0.05, [0.4, 0.25, 0.13]);
};
