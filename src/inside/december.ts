import * as THREE from "three";
import { BAND, type Ceiling } from "./lamps";
import { on, type Plan, type Point, type Segment } from "./plan";
import type { Put, Work } from "./ready";

const TIERS = 11,
  POINTS = 22,
  HIGH = 7.2,
  WIDE = 2.1,
  BULBS = 260,
  HANG = 0.5,
  SWAG = 5;
const near = ([ax, ay, bx, by]: Segment, x: number, y: number) => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};
/** The widest free place on the lowest floor that is open to the floor above. */
const court = function* (plan: Plan): Generator<"more", Point | null> {
  const s = plan.stories[0],
    up = plan.stories[1],
    walls = [...s.walls, ...s.rooms.flatMap((r) => r.front)];
  let best: Point | null = null,
    most = WIDE + 1.2;
  for (const h of up?.holes ?? []) {
    const xs = h.outer.map((p) => p[0]),
      ys = h.outer.map((p) => p[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.7) {
      yield "more";
      for (let y = Math.min(...ys); y < Math.max(...ys); y += 0.7) {
        if (!on([h], x, y) || !on(s.plates, x, y)) continue;
        const room = Math.min(
          ...walls.map((w) => near(w, x, y)),
          ...plan.ramps.map((r) => near([...r.low, ...r.high], x, y) - 0.6),
          ...h.outer.map((p, k) => near([...p, ...h.outer[(k + 1) % h.outer.length]], x, y) + 1),
        );
        if (room > most) {
          most = room;
          best = [x, y];
        }
      }
    }
  }
  return best;
};
export const december = function* (
  plan: Plan,
  ceilings: Map<number, Ceiling>,
  put: Put,
  garden: boolean,
  ready: (all: THREE.Group, tree: Point | null) => void,
): Work {
  const group = new THREE.Group(),
    at = garden ? null : yield* court(plan),
    bulbs: [number, number, number, number][] = [],
    spin = (k: number) => (Math.sin(k * 127.1) * 43758.5453) % 1;
  if (at) {
    const spots: number[] = [],
      ink: number[] = [],
      index: number[] = [],
      base = plan.stories[0].floor;
    for (let k = 0; k < TIERS; k += 1) {
      const u = k / TIERS,
        z = 0.75 + u * (HIGH - 1.2),
        wide = WIDE * (1 - u) ** 0.9 + 0.12,
        tall = 1.25 - u * 0.5,
        o = spots.length / 3;
      spots.push(0, z + tall, 0);
      ink.push(0.05, 0.13, 0.06);
      for (let q = 0; q < POINTS * 2; q += 1) {
        const a = (q / POINTS) * Math.PI + k * 1.7,
          out = wide * (q % 2 ? 0.7 : 0.94 + spin(k * 50 + q) * 0.1),
          g = q % 2 ? 0.035 : 0.12 + 0.05 * Math.abs(spin(q + k));
        spots.push(Math.cos(a) * out, z - (q % 2 ? -0.12 : 0.16), Math.sin(a) * out);
        ink.push(g * 0.36, g, g * 0.42);
      }
      for (let q = 0; q < POINTS * 2; q += 1) index.push(o, o + 1 + ((q + 1) % (POINTS * 2)), o + 1 + q);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(ink, 3));
    g.setIndex(index);
    const tree = new THREE.Mesh(
        g.toNonIndexed(),
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
      ),
      pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.6, 0.75, 20),
        new THREE.MeshStandardMaterial({ color: 0x5b3a22, roughness: 0.8 }),
      );
    tree.geometry.computeVertexNormals();
    tree.position.set(at[0], base, -at[1]);
    pot.position.set(at[0], base + 0.375, -at[1]);
    group.add(tree, pot);
    for (let k = 0; k < BULBS; k += 1) {
      const u = (k + 0.5) / BULBS,
        up = 1 - Math.sqrt(1 - u),
        a = k * 2.39996,
        r = WIDE * (1 - up) ** 0.9 * 0.93 + 0.08;
      bulbs.push([at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r, base + 0.85 + up * (HIGH - 1), 0.045]);
    }
    bulbs.push([at[0], at[1], base + HIGH + 0.35, 0.16]);
  }
  yield "frame";
  for (const s of plan.stories)
    for (const [k, { x, y, ux, uy }] of (ceilings.get(s.level)?.slats ?? []).entries())
      for (const side of [-1, 1]) {
        const u = (k % SWAG) / SWAG,
          e = side * (BAND.half + 0.03);
        bulbs.push([x + uy * e, y - ux * e, s.ceiling - 0.4 - HANG * 4 * u * (1 - u) * 0.6, 0.032]);
      }
  yield "more";
  const lights = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.2, 1.15) }),
      bulbs.length,
    ),
    m = new THREE.Matrix4();
  bulbs.forEach(([x, y, z, r], k) => lights.setMatrixAt(k, m.makeScale(r, r, r).setPosition(x, z, -y)));
  lights.frustumCulled = false;
  group.add(lights);
  yield* put(group);
  ready(group, at);
};
