import * as THREE from "three";
import { abutments, hidden } from "./abutment";
import ends from "./abutment.json";
import { patch } from "../core/core";
import { fromEdge, type Overhead } from "../city/shelter";
import { type Apron, ramps } from "./apron";
import { holds, level, plates } from "./deckfloor";
import { DASH, GAP, painted } from "../road/dashes";
import { BELLY, block, face, heap, raise, sheet } from "./masonry";
import { WET, WETTED } from "../neon/shader";
import { EARTH, RELIEF } from "../old/shader";
import { appear, type Held } from "../draw/batch";
import bridges from "../old/bridges.json" with { type: "json" };
import { across, type Open, parapets, within } from "./parapet";
import { past } from "../core/past";
import { onBridge } from "../old/quay";
import { slush } from "../winter/slush";
import type { Spiral } from "../stairs/spiral";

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
  rings: [number, number, number, number][][] /** Where its first ring has no wall, because a road goes on there. */;
  open?: Open /** Stairs that wind up to it. */;
  spirals?: Spiral[];
  v: number[];
  t: number[] /** For each corner the distance from the edge of the deck, where a square on it makes the distance from the kerb another one. Solarpunk and the 1890s have no square there. */;
  edge?: number[];
  grid: { x: number; y: number; n: number; z: number[] };
  roads: Road[];
  truss: [
    ax: number,
    ay: number,
    bx: number,
    by: number,
    low: number,
    high: number,
  ][] /** Its floor, when it is made of treads and not of a grid. */;
  top?: (x: number, y: number) => number | null;
  piers?: [x: number, y: number, ex: number, ey: number, wide: number, high: number, low: number, stone?: number][];
  aprons?: Apron[];
  when?: () => boolean;
}
const THICK = 1.15,
  CAP = 0.9,
  /** So far from the edge that it is asphalt and no sidewalk. */ LANES = 9,
  /** Asphalt, paving and kerb are as dark as those of src/city/look.ts under the usual air photo at the end of a bridge. */ top =
    patch(
      Object.assign(new THREE.MeshStandardMaterial({ roughness: 0.95 }), { defines: { ...WET } }),
      "deck",
      "attribute float rim, edge; varying float vRim; varying float vEdge; varying vec2 vAt; varying float vDream;",
      "vRim = rim; vEdge = edge; vAt = vec2(position.x, -position.z); vDream = dreamAt(vAt);",
      `varying float vRim; varying float vEdge; varying vec2 vAt; varying float vDream; float glaze = 0.95;${EARTH}${slush}`,
      {
        color_fragment: `float grit = noise2(vAt * 34.0) * 0.5 + noise2(vAt * 90.0) * 0.5; vec3 tar = vec3(0.204, 0.196, 0.183) * (0.86 + 0.26 * grit) * (0.9 + 0.2 * noise2(vAt * 0.4));
vec2 p = vAt / 1.5, f = fract(p); float w = fwidth(p.x) + 0.006, joint = 1.0 - box1(0.012, 0.988, f.x, w) * box1(0.012, 0.988, f.y, w); vec3 pave = vec3(0.326, 0.316, 0.297) * (0.9 + 0.14 * hash2(floor(p)) + 0.1 * (grit - 0.5)); pave = mix(pave, vec3(0.14), joint * 0.6);
float soft = fwidth(vRim) + 0.02, walk = 1.0 - smoothstep(2.5 - soft, 2.5 + soft, vRim), kerb = walk * smoothstep(2.3 - soft, 2.3 + soft, vRim); vec3 now = mix(mix(tar, pave, walk), vec3(0.40, 0.39, 0.37), kerb); if (oldAt(vAt) > 0.004) { float pxO = max(length(dFdx(vAt)), length(dFdy(vAt))); now = mix(now, mix(oldRoad(vAt, vEdge - 2.5, vec2(0.0), pxO), oldPlanks(vAt, vEdge - 2.5, vec2(0.0), vec2(0.86, 0.51), pxO), 1.0 - smoothstep(2.5 - soft, 2.5 + soft, vEdge)), oldAt(vAt)); }
float g1 = fbm(vAt * 0.9), g2 = noise2(vAt * 7.0), g3 = noise2(vAt * 19.0); vec3 lawn = mix(vec3(0.075, 0.135, 0.03), vec3(0.24, 0.31, 0.085), g1 * 0.55 + g2 * 0.25 + g3 * 0.25); lawn = mix(lawn, mix(vec3(0.60, 0.46, 0.14), vec3(0.48, 0.24, 0.40), step(0.5, noise2(vAt * 0.4))), step(0.88, g3) * step(0.45, g1) * 0.8);
vec2 b = vAt * mat2(0.86, 0.51, -0.51, 0.86) * vec2(5.5, 0.45); b.y += hash2(vec2(floor(b.x), 1.0)); float seam = 1.0 - box1(0.05, 0.95, fract(b.x), fwidth(b.x) + 0.03); vec3 board = mix(vec3(0.34, 0.22, 0.12), vec3(0.52, 0.36, 0.21), hash2(floor(b))) * (0.85 + 0.25 * noise2(vAt * vec2(3.0, 30.0))); board = mix(board, vec3(0.08), seam * 0.6 * (1.0 - smoothstep(0.3, 0.9, fwidth(b.x))));
if (uSeason.x > 0.1) { Ice ice = iceOn(vAt, tar, vRim - 2.5); float icy = (1.0 - walk) * (1.0 - vDream) * smoothstep(0.1, 0.7, uSeason.x); now = mix(now, ice.rgb, icy); glaze = mix(glaze, ice.rough, icy); ploughed = icy; } float bed = smoothstep(0.35, 0.45, vEdge) * (1.0 - smoothstep(2.2, 2.5, vEdge + 1.2 * noise2(vAt * 0.35))); diffuseColor.rgb = mix(now, mix(board, lawn, bed), smoothstep(0.2, 0.8, vDream));`,
        roughnessmap_fragment: "roughnessFactor = glaze;",
        normal_fragment_maps: RELIEF,
      },
      { ...WETTED },
    ),
  line = patch(
    new THREE.MeshStandardMaterial({
      roughness: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -8,
    }),
    "line",
    "varying float vDream; varying vec2 vAt;",
    "vAt = vec2(position.x, -position.z); vDream = dreamAt(vAt);",
    "varying float vDream; varying vec2 vAt;",
    { color_fragment: "if (vDream > 0.4 || oldAt(vAt) > 0.5) discard; diffuseColor.rgb = vec3(0.76);" },
  );
const all: {
    box: [number, number, number, number];
    rings: Deck["rings"];
    grid: Deck["grid"];
    top?: Deck["top"];
    when?: () => boolean;
    later?: boolean;
  }[] = [],
  named = new Set(bridges.later),
  lost: { held: readonly Held[]; group: THREE.Object3D; at?: readonly [number, number, ...number[]] }[] = [];
/** The floors that touch each square of 128 m. Heights are asked thousands of times a frame, and nearly all of the city has no bridge. */
const SQUARE = 128,
  near = new Map<number, typeof all>(),
  squareOf = (x: number, y: number): number => Math.floor(x / SQUARE) * 65536 + Math.floor(y / SQUARE),
  none: typeof all = [];
/** Was this bridge not there in the 1890s? */
export const younger = (d: Pick<Deck, "dry" | "name">): boolean => d.dry === 1 || named.has(d.name);
/** Remembers what is drawn of a bridge that was not there then. */
export const goes = (
  held: readonly Held[],
  group: THREE.Object3D,
  at?: readonly [number, number, ...number[]],
): void => {
  lost.push({ held, group, at });
};
/** Every frame: the later bridges are there in every version but the 1890s. */
export const bridging = (): void => {
  for (const { held, group, at } of lost) {
    const on = !past(at?.[0], at?.[1]);
    group.visible = on;
    for (const h of held) appear(h, on);
  }
};
export const lay = (d: Deck, gone = false) => {
  if (d.closed) return;
  const xs = d.rings[0].map((p) => p[0]),
    ys = d.rings[0].map((p) => p[1]);
  const floor: (typeof all)[number] = {
      box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
      rings: d.rings,
      grid: d.grid,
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
    if (x < d.box[0] || y < d.box[1] || x > d.box[2] || y > d.box[3] || !holds(d.rings, x, y)) continue;
    const h = d.top ? d.top(x, y) : level(d.grid, x, y);
    if (h === null) continue;
    best = best === null ? h : Math.max(best, h);
  }
  return best;
};
export const deckAt = (x: number, y: number): number | null =>
  highest(near.get(squareOf(x, y)) ?? none, x, y, past(x, y));
/** A floor with its distance from the kerb, and from the edge where that is another one. */
const paved = (v: number[], t: number[], edge?: number[]): THREE.Mesh => {
  const m = sheet(v, t, 4, "rim", top);
  m.geometry.setAttribute(
    "edge",
    edge ? new THREE.Float32BufferAttribute(edge, 1) : m.geometry.getAttribute("rim").clone(),
  );
  return m;
};
/** The earth and planks of a floor that lies on a model of its own. */
export const surface = (v: number[], t: number[]): THREE.Mesh => paved(v, t);
/** Does the way over this place lead over a bridge that was not there in the 1890s, and over none that stood in its place? */
export const unbuilt = (x: number, y: number): boolean =>
  !onBridge(x, y) &&
  all.some((d) => d.later && x >= d.box[0] && y >= d.box[1] && x <= d.box[2] && y <= d.box[3] && holds(d.rings, x, y));
const standing = (x0: number, y0: number, size: number) =>
  all.filter(({ box: [ax, ay, bx, by], when }) => !when && ax < x0 + size && bx > x0 && ay < y0 + size && by > y0);
/** Whether a bridge stands over a place of this block. Nothing grows up through its road. */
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
                ...some.filter((d) => holds(d.rings, x, y)).flatMap((d) => d.rings.map((r) => fromEdge(r, x, y))),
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
const pane = new THREE.MeshStandardMaterial({
    color: 0x7f97a3,
    roughness: 0.12,
    metalness: 0.35,
    side: THREE.DoubleSide,
  }),
  lid = new THREE.MeshStandardMaterial({ color: 0x8a8d8c, roughness: 0.85, side: THREE.DoubleSide }),
  HALL = 3.7;
/** A covered way over a street. Those are of the 1980s, so none hangs there in the 1890s. */
const hall = (scene: THREE.Object3D, d: Deck) => {
  const group = new THREE.Group(),
    glass: number[] = [],
    solid: number[] = [],
    strip = (to: number[], a: number[], b: number[], from: number, up: number) =>
      to.push(
        a[0],
        a[2] + from,
        -a[1],
        b[0],
        b[2] + from,
        -b[1],
        b[0],
        b[2] + up,
        -b[1],
        a[0],
        a[2] + from,
        -a[1],
        b[0],
        b[2] + up,
        -b[1],
        a[0],
        a[2] + up,
        -a[1],
      );
  for (const r of d.rings)
    for (let k = 1; k < r.length; k += 1) {
      strip(solid, r[k - 1], r[k], -HALL, -HALL + 0.7);
      strip(glass, r[k - 1], r[k], -HALL + 0.7, -0.6);
      strip(solid, r[k - 1], r[k], -0.6, 0.1);
    }
  for (const down of [0, HALL]) for (const o of d.t) solid.push(d.v[o * 4], d.v[o * 4 + 2] - down, -d.v[o * 4 + 1]);
  for (const [list, material] of [
    [glass, pane],
    [solid, lid],
  ] as const) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  let asked = false; // the shaders are made while it is shown for a moment
  Object.defineProperty(group, "visible", {
    get: () => asked || !past(),
    set: (on: boolean) => {
      asked = on;
    },
  });
  scene.add(group);
};
export const deck = (scene: THREE.Object3D, d: Deck) => {
  if (d.closed) {
    hall(scene, d);
    return;
  }
  const group = new THREE.Group(),
    walls = heap(),
    marks: number[] = [],
    order: number[] = [],
    kind = d.dry ? 1 : 0,
    road = d.roads.some((r) => r.lanes > 0);
  group.add(paved(d.v, d.t, d.edge));
  if (d.aprons?.length) {
    const ramp = ramps(d.aprons);
    group.add(paved(ramp.at, ramp.index));
  }
  for (const {
    rings: [[a, b, c, e]],
  } of plates(d))
    group.add(
      paved(
        [a, b, c, e].flatMap(([x, y, z]) => [x, y, z, LANES]),
        (b[0] - a[0]) * (c[1] - b[1]) > (b[1] - a[1]) * (c[0] - b[0]) ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2],
      ),
    );
  const under = [...d.v];
  for (let k = 2; k < under.length; k += 4) under[k] -= THICK;
  const belly = sheet(under, [...d.t].reverse(), 4, "rim", top),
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
  belly.geometry.dispose();
  const low = raise(dark);
  group.add(low);
  d.rings.forEach((r, n) => {
    for (const [a, b] of parapets(r, n ? [] : d.open))
      if (!across(d.roads, a, b))
        block(walls, [a[0], a[1], a[2] - 0.05], [b[0], b[1], b[2] - 0.05], 0.36, road ? 0.95 : 0.6, kind, -99);
  });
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
            (r === d.rings[0] && [a, b].some((p) => within(r, d.open ?? [], p)) ? -ends.below : road ? 1.02 : 0.67),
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
    const m = new THREE.Mesh(g, line);
    m.receiveShadow = true;
    group.add(m);
  }
  if (d.truss.length) group.add(steel(d.truss));
  scene.add(group);
};
