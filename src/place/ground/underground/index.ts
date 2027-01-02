import * as THREE from "three";
import { past } from "../../../base/core/old-city-check.ts";
import { BOTH, DREAM, type Edge, heap, type Node, sweep, TODAY } from "../../nature/water/extruded-banks.ts";
import { built } from "../../nature/water/shore-meshes.ts";
import { ASHLAR, BOARD, SLAB, WHITE } from "../../nature/water/surface-codes.ts";
import type { Spot } from "../bridges/ribbon-geometry.ts";
import { type Dug, follows, lookup, type Opening, type Passage, parted } from "./passages.ts";
import rules from "./under.json" with { type: "json" };
import { barriers, lay, nodesOf } from "./wall-faces.ts";

const none = () => null,
  all: Passage[] = [],
  empty: readonly number[] = [],
  ROOM = 2.2;
let holes: Dug["ground"] = {},
  floors: ReturnType<typeof lookup> = none,
  roofs: ReturnType<typeof lookup> = none,
  walls: readonly number[] | undefined;
export const dig = ({ passages: list, ground }: Dug): Passage[] => {
  all.push(...list);
  walls = undefined;
  holes = ground;
  floors = lookup(all.map((p) => p.floor));
  roofs = lookup(all.map((p) => p.roof));
  return list;
};
const ROOMS = 2;
export const part = (
  step: (x: number, y: number) => number | null,
  door: (x: number, y: number) => number | null,
): Passage[] => {
  for (const p of all) p.walls = parted(parted(p.walls, step), door, ROOMS);
  walls = undefined;
  return all;
};
export const rampAt = (x: number, y: number): number | null => (roofs(x, y) === null ? floors(x, y) : null);
export const lowAt = (x: number, y: number): number | null => (roofs(x, y) === null ? null : floors(x, y));
export const opening = (i: number, j: number): Opening | null => holes[`${i},${j}`] ?? null;
export const beneath = (a: Spot, b: Spot): ((x: number, y: number) => number | null) | null => {
  const x = (a[0] + b[0]) / 2,
    y = (a[1] + b[1]) / 2;
  return floors(x, y) !== null && (roofs(x, y) === null || all.some((p) => follows(p.ways, a, b))) ? floors : null;
};
export const held = (): readonly number[] =>
  past() ? empty : (walls ??= all.flatMap((p) => barriers(p.walls.map(([, n]) => n))));
export const down = (x: number, y: number, z: number): boolean => {
  const floor = past() ? null : floors(x, y);
  return floor !== null && z < floor + ROOM;
};
export const roofAt = (x: number, y: number, z: number): number | null => {
  const top = past() ? null : roofs(x, y);
  return top !== null && z < top ? top : null;
};

const { wall, deep, head, shade, lamp } = rules;
const HOLDS: Edge[] = [
    { a: [0, "level", 0], b: [0, "top", 0], kind: ASHLAR },
    { a: [0, "top", 0], b: [wall, "top", 0], kind: SLAB },
    { a: [wall, "top", 0], b: [wall, "top", -deep], kind: ASHLAR },
  ],
  INNER: Edge[] = [
    { a: [0, "level", 0], b: [0, "top", 0.05], kind: ASHLAR },
    { a: [0, "top", 0.05], b: [shade, "top", 0.05], kind: SLAB },
  ],
  PLAIN = INNER.slice(0, 1),
  LOOKS: Record<number, Edge[]> = { 2: INNER, 3: PLAIN };
const lights = (runs: Node[][]): THREE.Matrix4[] =>
  runs.flatMap((nodes) => {
    const long = nodes[nodes.length - 1].s,
      count = Math.max(1, Math.round(long / lamp.every)),
      out: THREE.Matrix4[] = [],
      up = new THREE.Vector3(0, 1, 0);
    for (let c = 0; c < count; c += 1) {
      const s = ((c + 0.5) * long) / count,
        k = Math.max(
          1,
          nodes.findIndex((n) => n.s >= s),
        ),
        a = nodes[k - 1],
        b = nodes[k],
        t = (s - a.s) / (b.s - a.s || 1),
        x = a.x + (b.x - a.x) * t - a.ox * lamp.off,
        y = a.y + (b.y - a.y) * t - a.oy * lamp.off,
        z = a.top + (b.top - a.top) * t - lamp.drop;
      out.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, z, -y),
          new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(b.y - a.y, b.x - a.x)),
          new THREE.Vector3(lamp.long, lamp.tall, 0.06),
        ),
      );
    }
    return out;
  });
export const passages = (scene: THREE.Object3D, list: Passage[]): THREE.Group => {
  const group = new THREE.Group();
  scene.add(group);
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.22, 0.86) }),
    box = new THREE.BoxGeometry(1, 1, 1);
  for (const p of list) {
    const h = heap(),
      inner: Node[][] = [];
    lay(h, p.floor, SLAB);
    lay(h, p.roof, WHITE, TODAY);
    lay(h, p.roof, BOARD, DREAM);
    for (const [kind, n] of p.walls) {
      const nodes = nodesOf(n);
      sweep(h, nodes, LOOKS[kind] ?? HOLDS, BOTH, LOOKS[kind] ? 0 : 3);
      if (LOOKS[kind]) inner.push(nodes);
    }
    for (const [ax, ay, bx, by, nx, ny, la, lb, ha, hb] of p.gates) {
      const l = Math.hypot(bx - ax, by - ay),
        ex = ((bx - ax) / l) * wall,
        ey = ((by - ay) / l) * wall;
      sweep(
        h,
        [
          { x: ax - ex, y: ay - ey, ox: -nx, oy: -ny, level: la, top: ha, s: 0 },
          { x: bx + ex, y: by + ey, ox: -nx, oy: -ny, level: lb, top: hb, s: l + wall * 2 },
        ],
        [
          { a: [head, "level", 0], b: [0, "level", 0], kind: SLAB },
          { a: [0, "level", 0], b: [0, "top", 0], kind: ASHLAR },
          { a: [0, "top", 0], b: [head, "top", 0], kind: SLAB },
          { a: [head, "top", 0], b: [head, "level", 0], kind: ASHLAR },
        ],
        BOTH,
        3,
      );
    }
    group.add(built(h));
    const at = lights(inner),
      m = new THREE.InstancedMesh(box, glow, at.length);
    at.forEach((o, k) => {
      m.setMatrixAt(k, o);
    });
    m.computeBoundingSphere();
    group.add(m);
  }
  return group;
};
