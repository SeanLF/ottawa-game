import * as THREE from "three";
import { past } from "../../../base/core/old-city-check.ts";
import { clear, glow, panes } from "../../../base/design/glass-materials.ts";
import { appear, type Held } from "../../../base/drawing/batch.ts";
import { oneCopy } from "../../../base/drawing/free-after-upload.ts";
import { joined } from "../../../base/drawing/merge-meshes.ts";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";
import bridges from "../../buildings/old-town/bridges.json" with { type: "json" };
import { onBridge } from "../../buildings/old-town/quay.ts";
import { fromEdge, type Overhead } from "../city-blocks/shelter.ts";
import { DASH, GAP, painted } from "../roads/lane-dashes.ts";
import type { Spiral } from "../stairs/spiral-geometry.ts";
import ends from "./abutment.json" with { type: "json" };
import { abutments, hidden } from "./abutment.ts";
import { type Apron, ramps } from "./bridge-ramps.ts";
import covering from "./covered-bridges.json" with { type: "json" };
import { covered } from "./covered-bridges.ts";
import { contains, holds, level, type Outline, outline, plates } from "./deck-floor.ts";
import { belly as lowest } from "./deck-underside.ts";
import { type Open, within } from "./parapet.ts";
import { RAILS, railOn, railsAmong, SUNK } from "./rails.ts";
import { measured, sides } from "./side-measurement.ts";
import { BELLY, block, face, heap, raise, sheet } from "./stonework.ts";

interface Road {
  line: [number, number, number][];
  wide: number;
  lanes: number;
  way: string;
}
export interface Deck {
  name: string;
  dry: number;
  closed?: number;
  rings: [number, number, number, number][][];
  open?: Open;
  spirals?: Spiral[];
  v: number[];
  t: number[];
  edge?: number[];
  grid: { x: number; y: number; n: number; z: number[] | Float64Array };
  roads: Road[];
  truss: [ax: number, ay: number, bx: number, by: number, low: number, high: number][];
  top?: (x: number, y: number) => number | null;
  piers?: [x: number, y: number, ex: number, ey: number, wide: number, high: number, low: number, stone?: number][];
  aprons?: Apron[];
  when?: () => boolean;
}
const THICK = 1.15,
  CAP = 0.9,
  LANES = 9,
  top = named("deck", new THREE.MeshStandardMaterial({ roughness: 0.95 })),
  line = named(
    "line",
    new THREE.MeshStandardMaterial({
      roughness: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -8,
    }),
  );
const all: (Outline & {
    grid: Deck["grid"];
    top?: Deck["top"];
    when?: () => boolean;
    later?: boolean;
  })[] = [],
  laterDecks = new Set(bridges.later),
  lost: {
    held: readonly Held[];
    group: THREE.Object3D;
    at?: readonly [number, number, ...number[]];
    when?: () => boolean;
  }[] = [];
const SQUARE = 128,
  near = new Map<number, typeof all>(),
  squareOf = (x: number, y: number): number => Math.floor(x / SQUARE) * 65536 + Math.floor(y / SQUARE),
  none: typeof all = [];
export const younger = (d: Pick<Deck, "dry" | "name">): boolean => d.dry === 1 || laterDecks.has(d.name);
export const goes = (
  held: readonly Held[],
  group: THREE.Object3D,
  at?: readonly [number, number, ...number[]],
  when?: () => boolean,
): void => {
  lost.push({ held, group, at, when });
};
export const bridging = (): void => {
  for (const { held, group, at, when } of lost) {
    const on = !past(at?.[0], at?.[1]) && (!when || when());
    group.visible = on;
    for (const h of held) appear(h, on);
  }
};
export interface NamedDeck {
  name: string;
  shape: Outline;
}
export const layCity = (decks: Deck[]): NamedDeck[] =>
  decks.map((d) => {
    const shape = outline(d.rings);
    d.grid.z = Float64Array.from(d.grid.z);
    lay(d, younger(d), shape);
    return { name: d.name, shape };
  });
export const lay = (d: Deck, gone = false, shape?: Outline) => {
  if (d.closed) return;
  const floor: (typeof all)[number] = {
      ...(shape ?? outline(d.rings)),
      grid: { ...d.grid, z: d.grid.z instanceof Float64Array ? d.grid.z : Float64Array.from(d.grid.z) },
      top: d.top,
      when: d.when,
      later: gone,
    },
    [x0, y0, x1, y1] = floor.box;
  all.push(floor);
  for (let i = Math.floor(x0 / SQUARE); i <= Math.floor(x1 / SQUARE); i += 1)
    for (let j = Math.floor(y0 / SQUARE); j <= Math.floor(y1 / SQUARE); j += 1) {
      const k = i * 65536 + j,
        had = near.get(k);
      if (had) had.push(floor);
      else near.set(k, [floor]);
    }
  for (const { rings, grid } of plates(d))
    lay({ ...d, rings: rings as Deck["rings"], grid, roads: [], top: undefined }, gone);
};
const highest = (some: typeof all, x: number, y: number, old = false): number | null => {
  let best: number | null = null;
  for (const d of some) {
    if ((d.when && !d.when()) || (old && d.later)) continue;
    if (x < d.box[0] || y < d.box[1] || x > d.box[2] || y > d.box[3]) continue;
    if (!contains(d, x, y)) continue;
    const h = d.top ? d.top(x, y) : level(d.grid, x, y);
    if (h === null) continue;
    best = best === null ? h : Math.max(best, h);
  }
  return best;
};
export const deckAt = (x: number, y: number): number | null =>
  highest(near.get(squareOf(x, y)) ?? none, x, y, past(x, y));
export const bellyAt = (x: number, y: number, z: number, seen?: number): number | null => {
  const some = near.get(squareOf(x, y)) ?? none,
    gone = past(x, y);
  return lowest(
    some.flatMap((d) => highest([d], x, y, gone) ?? []),
    THICK,
    z,
    seen,
  );
};
const laid = (mesh: THREE.Mesh, rings: Deck["rings"] | []): THREE.Mesh => {
  const g = mesh.geometry.toNonIndexed(),
    at = g.getAttribute("position"),
    rim = g.getAttribute("rim"),
    along = new Float32Array(at.count),
    list = sides(rings),
    corner = (q: number) => [at.getX(q), -at.getZ(q), rim.getX(q)];
  for (let k = 0; k + 2 < at.count; k += 3) along.set(measured(list, [corner(k), corner(k + 1), corner(k + 2)]), k);
  g.setAttribute("along", new THREE.BufferAttribute(along, 1));
  mesh.geometry.dispose();
  mesh.geometry = g;
  return mesh;
};
const paved = (v: number[], t: number[], rings: Deck["rings"] | [], edge?: number[]): THREE.Mesh => {
  const m = sheet(v, t, 4, "rim", top);
  m.geometry.setAttribute(
    "edge",
    edge ? new THREE.Float32BufferAttribute(edge, 1) : m.geometry.getAttribute("rim").clone(),
  );
  return laid(m, rings);
};
const DRIVEN = /^(motorway|trunk)/,
  WALK = 2.5;
const walkless = ({ roads, v }: Pick<Deck, "roads" | "v">): number[] =>
  roads.length && roads.every(({ way }) => DRIVEN.test(way)) ? v.map((n, k) => (k % 4 === 3 ? n + WALK : n)) : v;
export const surface = (v: number[], t: number[]): THREE.Mesh => paved(v, t, []);
export const unbuilt = (x: number, y: number): boolean =>
  !onBridge(x, y) &&
  all.some((d) => d.later && x >= d.box[0] && y >= d.box[1] && x <= d.box[2] && y <= d.box[3] && contains(d, x, y));
const standing = (x0: number, y0: number, size: number) =>
  all.filter(({ box: [ax, ay, bx, by], when }) => !when && ax < x0 + size && bx > x0 && ay < y0 + size && by > y0);
export const spanned = (x0: number, y0: number, size: number): ((x: number, y: number) => boolean) => {
  const some = standing(x0, y0, size);
  return some.length ? (x, y) => highest(some, x, y) !== null : () => false;
};
export const overhead = (x0: number, y0: number, size: number): Overhead | null => {
  const some = standing(x0, y0, size);
  return some.length
    ? (x, y) => {
        const z = highest(some, x, y);
        return z === null
          ? null
          : {
              z,
              edge: Math.min(
                ...some
                  .filter((d) => contains(d, x, y))
                  .map(({ xy, offsets }) => {
                    let best = Infinity;
                    for (let i = 1; i < offsets.length; i++)
                      best = Math.min(best, fromEdge(xy.subarray(offsets[i - 1], offsets[i]), x, y));
                    return best;
                  }),
              ),
            };
      }
    : null;
};
const iron = new THREE.MeshStandardMaterial({ color: 0x6f7672, roughness: 0.75, metalness: 0.15 }),
  unit = new THREE.BoxGeometry(1, 1, 1);
const steel = (panels: Deck["truss"]) => {
  const bars: THREE.Matrix4[] = [],
    up = new THREE.Vector3(0, 0, 1);
  const bar = (a: THREE.Vector3, b: THREE.Vector3, wide: number, tall = wide) => {
    const way = b.clone().sub(a),
      long = way.length();
    if (long > 0.3)
      bars.push(
        new THREE.Matrix4().compose(
          a.clone().add(b).multiplyScalar(0.5),
          new THREE.Quaternion().setFromUnitVectors(up, way.normalize()),
          new THREE.Vector3(wide, tall, long),
        ),
      );
  };
  const at = (k: number, side: 0 | 1, top: boolean) => {
      const p = panels[k];
      return new THREE.Vector3(p[side * 2], top ? p[5] : p[4] + 0.2, -p[side * 2 + 1]);
    },
    tall = (k: number) => panels[k][5] - panels[k][4] > 3.5;
  for (let k = 0; k < panels.length; k += 1) {
    for (const side of [0, 1] as const) {
      if (tall(k)) bar(at(k, side, false), at(k, side, true), 0.38);
      if (k + 1 === panels.length || (!tall(k) && !tall(k + 1))) continue;
      bar(
        tall(k) ? at(k, side, true) : at(k, side, false),
        tall(k + 1) ? at(k + 1, side, true) : at(k + 1, side, false),
        0.6,
        0.7,
      );
      bar(at(k, side, false), at(k + 1, side, false), 0.5, 0.6);
      if (tall(k) && tall(k + 1)) bar(at(k, side, k % 2 === 0), at(k + 1, side, k % 2 === 1), 0.3);
    }
    if (tall(k)) {
      bar(at(k, 0, true), at(k, 1, true), 0.4);
      if (k + 1 < panels.length && tall(k + 1)) {
        bar(at(k, 0, true), at(k + 1, 1, true), 0.18);
        bar(at(k, 1, true), at(k + 1, 0, true), 0.18);
      }
    }
  }
  const m = new THREE.InstancedMesh(unit, iron, bars.length);
  bars.forEach((b, k) => {
    m.setMatrixAt(k, b);
  });
  m.castShadow = m.receiveShadow = true;
  m.computeBoundingSphere();
  return m;
};
const PANE = clear(),
  LIGHT = glow(),
  FRAME = new THREE.MeshStandardMaterial({ color: 0x8a8d8c, roughness: 0.45, metalness: 0.5, side: THREE.DoubleSide });
const hall = (scene: THREE.Object3D, d: Deck) => {
  const group = new THREE.Group(),
    made = covered(d.rings, d);
  for (const [list, material] of [
    [made.glass, PANE],
    [made.frame, FRAME],
    [made.light, LIGHT],
  ] as const) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
    if (material === LIGHT)
      g.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(
          list.map((_, k) => covering.glow[k % 3]),
          3,
        ),
      );
    g.computeVertexNormals();
    const m = new THREE.Mesh(oneCopy(g), material);
    if (material === PANE) panes(m);
    m.castShadow = m.receiveShadow = material === FRAME;
    group.add(m);
  }
  let asked = false;
  Object.defineProperty(group, "visible", {
    get: () => asked || !past(),
    set: (on: boolean) => {
      asked = on;
    },
  });
  scene.add(group);
};
export const deck = (
  scene: THREE.Object3D,
  d: Deck,
  decks: readonly Deck[] | { runs: ReturnType<typeof railsAmong> } = [d],
) => {
  if (d.closed) {
    hall(scene, d);
    return;
  }
  const group = new THREE.Group(),
    walls = heap(),
    marks: number[] = [],
    order: number[] = [],
    kind = d.dry ? 1 : 0;
  group.add(paved(walkless(d), d.t, d.rings, d.edge));
  if (d.aprons?.length) {
    const ramp = ramps(d.aprons);
    group.add(paved(ramp.at, ramp.index, d.rings));
  }
  for (const {
    rings: [[a, b, c, e]],
  } of plates(d))
    group.add(
      paved(
        [a, b, c, e].flatMap(([x, y, z]) => [x, y, z, LANES]),
        (b[0] - a[0]) * (c[1] - b[1]) > (b[1] - a[1]) * (c[0] - b[0]) ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2],
        d.rings,
      ),
    );
  const under = [...d.v];
  for (let k = 2; k < under.length; k += 4) under[k] -= THICK;
  const belly = laid(sheet(under, [...d.t].reverse(), 4, "rim", top), []),
    dark = heap();
  for (let k = 0; k < d.t.length; k += 3) {
    const p = [2, 1, 0].map((q) => {
      const o = d.t[k + q] * 4;
      return [under[o], under[o + 1], under[o + 2]] as [number, number, number];
    });
    face(
      dark,
      p,
      p.map(([x, y]) => [x, y]),
      BELLY,
      -99,
    );
  }
  if (!belly.geometry.getAttribute("edge"))
    belly.geometry.setAttribute("edge", belly.geometry.getAttribute("rim").clone());
  belly.geometry.dispose();
  const low = raise(dark);
  group.add(low);
  const { top: high, thick } = RAILS[railOn(d)];
  for (const [a, b] of "runs" in decks ? decks.runs : railsAmong(d, decks))
    block(walls, [a[0], a[1], a[2] - SUNK], [b[0], b[1], b[2] - SUNK], thick, high + SUNK, kind, -99);
  for (const r of d.rings) {
    let far = 0;
    for (let k = 1; k < r.length; k += 1) {
      const [ax, ay, az, al] = r[k - 1],
        [bx, by, bz, bl] = r[k],
        l = Math.hypot(bx - ax, by - ay),
        room = Math.min(az - al, bz - bl),
        foot = room < 2.8 ? [Math.min(al, az) - 1.4, Math.min(bl, bz) - 1.4] : [az - THICK, bz - THICK];
      face(
        walls,
        [
          [ax, ay, foot[0]],
          [bx, by, foot[1]],
          [bx, by, bz],
          [ax, ay, az],
        ],
        [
          [far, foot[0]],
          [far + l, foot[1]],
          [far + l, bz],
          [far, az],
        ],
        kind,
        -99,
      );
      far += l;
    }
  }
  for (const r of d.rings)
    for (const { front, piers } of abutments(r)) {
      if (front) {
        const low = Math.min(front[0][3], front[1][3]) - ends.deep * 2,
          wall = hidden(front, (x, y) => level(d.grid, x, y));
        wall.slice(1).forEach(([bx, by, bz, to], k) => {
          const [ax, ay, az, from] = wall[k];
          face(
            walls,
            [
              [ax, ay, low],
              [bx, by, low],
              [bx, by, bz],
              [ax, ay, az],
            ],
            [
              [from, low],
              [to, low],
              [to, bz],
              [from, az],
            ],
            kind,
            -99,
          );
        });
      }
      for (const [a, b] of piers) {
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          ux = (b[0] - a[0]) / long,
          uy = (b[1] - a[1]) / long,
          side = holds(d.rings, (a[0] + b[0]) / 2 - uy * 0.5, (a[1] + b[1]) / 2 + ux * 0.5) ? -1 : 1,
          off = side * (ends.out / 2 - 0.2),
          low = Math.min(a[3], b[3]) - ends.deep,
          spot = (p: typeof a, on: number): [number, number, number] => [
            p[0] - uy * off + ux * on,
            p[1] + ux * off + uy * on,
            low + p[2] - a[2],
          ];
        block(
          walls,
          spot(a, -0.3),
          spot(b, 0.3),
          ends.out,
          a[2] -
            low +
            (r === d.rings[0] && [a, b].some((p) => within(r, d.open ?? [], p)) ? -ends.below : high + ends.above),
          kind,
          -99,
        );
      }
    }
  for (const r of d.roads) {
    if (!r.lanes || !painted(r.line)) continue;
    const edge = (r.lanes * 3.6) / 2;
    for (let q = 1; q < r.lanes; q += 1) {
      const side = q * 3.6 - edge;
      let far = 0;
      for (let k = 1; k < r.line.length; k += 1) {
        const [ax, ay, az] = r.line[k - 1],
          [bx, by, bz] = r.line[k],
          l = Math.hypot(bx - ax, by - ay) || 1,
          nx = -(by - ay) / l,
          ny = (bx - ax) / l,
          o = marks.length / 3;
        if (Math.floor(far / DASH) % (1 + GAP) === 0) {
          for (const [x, y, z, s] of [
            [ax, ay, az, -1],
            [bx, by, bz, -1],
            [bx, by, bz, 1],
            [ax, ay, az, 1],
          ])
            marks.push(x + nx * (side + s * 0.07), z + 0.03, -(y + ny * (side + s * 0.07)));
          order.push(o, o + 1, o + 2, o, o + 2, o + 3);
        }
        far += l;
      }
    }
  }
  for (const [x, y, ex, ey, wide, high, low, stone] of d.piers ?? []) {
    const cap = high - THICK - (stone ? 0.6 : CAP),
      across = (s: number, z: number, long = 0): [number, number, number] => [
        x - ey * wide * s + ex * long,
        y + ex * wide * s + ey * long,
        z,
      ];
    if (stone) {
      block(walls, across(-0.56, cap), across(0.56, cap), 4.2, 0.6, 0, -99);
      block(walls, across(-0.5, low - 3), across(0.5, low - 3), 3.2, cap - low + 3, 0, -99);
      continue;
    }
    block(walls, across(-0.45, cap), across(0.45, cap), 1.3, CAP, kind, -99);
    for (const s of [-0.32, 0.32])
      block(walls, across(s, low - 2, -0.55), across(s, low - 2, 0.55), 1.1, cap - low + 2, kind, -99);
  }
  group.add(raise(walls));
  if (marks.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(marks, 3));
    g.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(
        marks.map((_, k) => (k % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    g.setIndex(order);
    const m = new THREE.Mesh(oneCopy(g), line);
    m.receiveShadow = true;
    group.add(m);
  }
  if (d.truss.length) group.add(steel(d.truss));
  scene.add(joined(group));
};
