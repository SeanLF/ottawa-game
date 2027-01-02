import * as THREE from "three";
import { attribute } from "three/tsl";
import { hash } from "../../../base/core/hash-noise.ts";
import { cellOf } from "../../../base/core/spatial-hash-cells.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { guests, type Spot as Plant, plotOf } from "../../nature/plants/shrubs.ts";
import { BOTH, DREAM, face, type Heap, heap, type Spot, TODAY } from "../../nature/water/extruded-banks.ts";
import { built } from "../../nature/water/shore-meshes.ts";
import { ASHLAR, BOARD, MOSSY, OAK, SLAB } from "../../nature/water/surface-codes.ts";
import { rampAt } from "../underground/index.ts";
import { type Cut, type Flight, flatAt, flight, footed, type Stair, standing, stepsOf } from "./stair-flight.ts";
import { bandsOf } from "./stair-paint.ts";
import { beds } from "./stair-planters.ts";
import rules from "./stairs.json" with { type: "json" };

const all = new Map<number, ReturnType<typeof stepsOf>[]>(),
  CELL = 64,
  PLOT = 128;
export const settle = (stairs: Stair[]): Flight[] =>
  stairs.map((stair) => {
    const f = flight(footed(stair, rampAt)),
      surface = stepsOf(f);
    for (let a = Math.floor(f.box[0] / CELL); a <= Math.floor(f.box[2] / CELL); a += 1)
      for (let b = Math.floor(f.box[1] / CELL); b <= Math.floor(f.box[3] / CELL); b += 1)
        all.set(cellOf(a, b), [...(all.get(cellOf(a, b)) ?? []), surface]);
    return f;
  });
export const stairAt = (x: number, y: number): number | null => {
  const near = all.get(cellOf(Math.floor(x / CELL), Math.floor(y / CELL)));
  if (near)
    for (const surface of near) {
      const z = standing(surface, x, y);
      if (z !== null) return z;
    }
  return null;
};
const beside = (c: Cut, off: number, z: number): Spot => [c.x + c.nx * off, c.y + c.ny * off, z];
const build = (h: Heap, f: Flight) => {
  const { stair, cuts, risers, rise } = f,
    half = stair.wide / 2,
    { wide, over, least, deep, hold } = rules.cheek,
    curb = stair.n >= least ? over : 0,
    board = stair.sort === 1,
    wall = board ? OAK : ASHLAR,
    cap = board ? BOARD : SLAB,
    risen = new Set(risers.map((s) => Math.round(s * 1000) / 1000));
  const looks: [tread: number, riser: number, show: number][] = board
    ? [[BOARD, BOARD, BOTH]]
    : [
        [stair.sort === 2 ? ASHLAR : SLAB, SLAB, TODAY],
        [BOARD, MOSSY, DREAM],
      ];
  cuts.forEach((a, k) => {
    const b = cuts[k + 1],
      z = flatAt(f, a.s + 1e-3),
      low = Math.min(a.low, a.line) - deep;
    for (const [tread, riser, show] of looks) {
      if (risen.has(a.s))
        face(
          h,
          [beside(a, half, z - rise), beside(a, -half, z - rise), beside(a, -half, z), beside(a, half, z)],
          [
            [0, z - rise],
            [stair.wide, z - rise],
            [stair.wide, z],
            [0, z],
          ],
          riser,
          low,
          show,
        );
      if (b && b.s - a.s > 0.005)
        face(
          h,
          [beside(a, half, z), beside(a, -half, z), beside(b, -half, z), beside(b, half, z)],
          [
            [a.s, 0],
            [a.s, stair.wide],
            [b.s, stair.wide],
            [b.s, 0],
          ],
          tread,
          low,
          show,
        );
    }
  });
  for (const [c, z, way] of [
    [cuts[0], flatAt(f, cuts[0].s + 1e-3), 1],
    [cuts[cuts.length - 1], f.foot + stair.n * rise, -1],
  ] as const) {
    const down = Math.min(c.low, c.line, ...c.bank) - deep;
    for (const [, riser, show] of looks)
      face(
        h,
        [
          beside(c, half * way, down),
          beside(c, -half * way, down),
          beside(c, -half * way, z),
          beside(c, half * way, z),
        ],
        [
          [0, down],
          [stair.wide, down],
          [stair.wide, z],
          [0, z],
        ],
        riser,
        down,
        show,
      );
  }
  const rail = cuts.filter((c, k) => !k || k === cuts.length - 1 || !risen.has(c.s) || k % 6 === 0),
    floor = (c: Cut) => Math.min(c.low, c.line) - deep;
  for (const side of [1, -1]) {
    const inner = side * half,
      outer = side * (half + wide),
      top = (c: Cut) => Math.max(c.line + rise + curb, c.bank[side > 0 ? 0 : 1] + hold);
    rail.slice(1).forEach((b, k) => {
      const a = rail[k];
      for (const off of [inner, outer])
        face(
          h,
          [beside(a, off, floor(a)), beside(b, off, floor(b)), beside(b, off, top(b)), beside(a, off, top(a))],
          [
            [a.s, floor(a)],
            [b.s, floor(b)],
            [b.s, top(b)],
            [a.s, top(a)],
          ],
          wall,
          floor(a),
          BOTH,
        );
      face(
        h,
        [beside(a, inner, top(a)), beside(b, inner, top(b)), beside(b, outer, top(b)), beside(a, outer, top(a))],
        [
          [a.s, 0],
          [b.s, 0],
          [b.s, wide],
          [a.s, wide],
        ],
        cap,
        floor(a),
        BOTH,
      );
    });
    for (const c of [rail[0], rail[rail.length - 1]])
      face(
        h,
        [beside(c, inner, floor(c)), beside(c, outer, floor(c)), beside(c, outer, top(c)), beside(c, inner, top(c))],
        [
          [0, floor(c)],
          [wide, floor(c)],
          [wide, top(c)],
          [0, top(c)],
        ],
        wall,
        floor(c),
        BOTH,
      );
  }
};
const paint = Object.assign(
  new Surface("painted steps", () => ({ look: "step", tone: attribute<"vec3">("color", "vec3") })),
  { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 },
);
const colours = (flights: Flight[]): THREE.Mesh => {
  const bands = bandsOf(flights),
    g = new THREE.BufferGeometry(),
    hue = new THREE.Color(),
    side = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      bands.flatMap(({ corners }) => corners.flatMap(([x, y, z]) => [x, z, -y])),
      3,
    ),
  );
  g.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      bands.flatMap(({ corners: [a, b] }) => {
        side
          .set(b[0] - a[0], 0, a[1] - b[1])
          .cross(up)
          .normalize();
        return [0, 1, 2, 3].flatMap(() => side.toArray());
      }),
      3,
    ),
  );
  g.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(
      bands.flatMap(({ tone }) => {
        hue.set(tone);
        return [0, 1, 2, 3].flatMap(() => hue.toArray());
      }),
      3,
    ),
  );
  g.setIndex(bands.flatMap((_, k) => [0, 1, 2, 0, 2, 3].map((q) => k * 4 + q)));
  return Object.assign(new THREE.Mesh(g, paint), { receiveShadow: true, name: "painted steps" });
};
export const stairs = (scene: THREE.Object3D, flights: Flight[]): THREE.Group => {
  const group = new THREE.Group();
  scene.add(group);
  const heaps = new Map<string, Heap>(),
    green = new Map<string, Plant[]>();
  for (const f of flights) {
    const key = [f.box[0], f.box[1]].map((v) => Math.floor(v / rules.tile)).join(),
      h = heaps.get(key) ?? heap();
    heaps.set(key, h);
    build(h, f);
    for (const p of beds(f, hash)) {
      const spot = `${Math.floor(p.x / PLOT)},${Math.floor(p.y / PLOT)}`;
      green.set(spot, [...(green.get(spot) ?? []), p]);
    }
  }
  for (const h of heaps.values()) group.add(built(h));
  group.add(colours(flights));
  for (const [spot, list] of green) {
    const [a, b] = spot.split(",").map(Number);
    guests.add(plotOf((a + 0.5) * PLOT, (b + 0.5) * PLOT, list));
  }
  return group;
};
