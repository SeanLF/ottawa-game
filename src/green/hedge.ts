import * as THREE from "three";
import { z } from "zod";
import { dice, hashText } from "../core/chance.ts";
import { SHRUBS, type Shrub } from "./kinds.ts";
import { CARD, CORE, Shape } from "./shape.ts";
import raw from "./hedges.json" with { type: "json" };

const n = z.number();
const hedgeRow = z.strictObject({
  kind: z.enum(["cedar", "box", "planter"]),
  leaf: n.positive(),
  density: n.int().positive(),
  tilt: n.min(0).max(1.5),
  colour: z.tuple([n, n, n]),
});
export type HedgeRow = z.infer<typeof hedgeRow>;
export const hedges = z
  .array(hedgeRow)
  .length(3)
  .refine((rows) => new Set(rows.map((r) => r.kind)).size === 3)
  .parse(raw.kinds) as readonly (HedgeRow & { kind: Shrub })[];
export const hedgeTints = new Map(hedges.map((row) => [SHRUBS.indexOf(row.kind), row.colour] as const));

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
interface Face {
  o: THREE.Vector3;
  u: THREE.Vector3;
  w: THREE.Vector3;
  n: THREE.Vector3;
}
const SIDES: readonly Face[] = [
  { o: V(-0.5, 0, 0.5), u: V(1, 0, 0), w: V(0, 1, 0), n: V(0, 0, 1) },
  { o: V(0.5, 0, -0.5), u: V(-1, 0, 0), w: V(0, 1, 0), n: V(0, 0, -1) },
  { o: V(0.5, 0, 0.5), u: V(0, 0, -1), w: V(0, 1, 0), n: V(1, 0, 0) },
  { o: V(-0.5, 0, -0.5), u: V(0, 0, 1), w: V(0, 1, 0), n: V(-1, 0, 0) },
  { o: V(-0.5, 1, 0.5), u: V(1, 0, 0), w: V(0, 0, -1), n: V(0, 1, 0) },
];
const faceCode = (n: THREE.Vector3) => (Math.abs(n.y) > 0.5 ? 3 : Math.abs(n.x) > 0.5 ? 2 : 1);
const coreFace = (s: Shape, face: Face) => {
  const { o, u, w, n } = face,
    code = faceCode(n),
    at = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ].map(([i, j]) => {
      const p = o.clone().addScaledVector(u, i).addScaledVector(w, j),
        dir = n
          .clone()
          .add(V(p.x * 0.3 * Math.abs(n.y), (p.y - 0.5) * 0.5, p.z * 0.6))
          .normalize();
      return s.corner(p, dir, i, j, [CORE, 0.1 + 0.15 * p.y, 0, code]);
    });
  s.index.push(at[0], at[1], at[2], at[0], at[2], at[3]);
};
const cardAt = (s: Shape, face: Face, row: HedgeRow, r: () => number, radius: number) => {
  const mid = face.o.clone().addScaledVector(face.u, r()).addScaledVector(face.w, r()),
    spin = r() * 6.283,
    tangent = face.u.clone().multiplyScalar(Math.cos(spin)).addScaledVector(face.w, Math.sin(spin)),
    flat = face.n
      .clone()
      .addScaledVector(tangent, (r() * 2 - 1) * row.tilt)
      .normalize(),
    helper = Math.abs(flat.y) < 0.9 ? V(0, 1, 0) : face.u,
    side0 = new THREE.Vector3().crossVectors(helper, flat).normalize(),
    up0 = new THREE.Vector3().crossVectors(flat, side0).normalize(),
    turn = r() * 6.283,
    c = Math.cos(turn),
    t = Math.sin(turn),
    side = side0.clone().multiplyScalar(c).addScaledVector(up0, t).multiplyScalar(radius),
    up = up0.clone().multiplyScalar(c).addScaledVector(side0, -t).multiplyScalar(radius);
  s.card(mid, side, up, face.n, [(p) => 0.55 + 0.4 * Math.min(1, Math.max(0, p.y)), 0.4, r()]);
};
const shell = (s: Shape, row: HedgeRow, far: boolean) => {
  const r = dice(hashText(row.kind)),
    total = Math.max(1, Math.round(row.density * (far ? 0.25 : 1))),
    radius = row.leaf / Math.SQRT2;
  let card = 0;
  SIDES.forEach((face, f) => {
    const many = Math.floor(total / SIDES.length) + (f < total % SIDES.length ? 1 : 0);
    for (let k = 0; k < many; k += 1) {
      cardAt(s, face, row, r, radius);
      card += 1;
    }
  });
  return card;
};
export const hedge = (row: HedgeRow, far = false): THREE.BufferGeometry => {
  const s = new Shape();
  for (const face of SIDES) coreFace(s, face);
  shell(s, row, far);
  return s.done();
};
export const cardCount = (g: THREE.BufferGeometry): number => {
  const part = g.getAttribute("part");
  let cards = 0;
  for (let k = 0; k < part.count; k += 1) if (part.getX(k) === CARD) cards += 1;
  return cards / 4;
};
export const coreCount = (g: THREE.BufferGeometry): number => {
  const part = g.getAttribute("part");
  let core = 0;
  for (let k = 0; k < part.count; k += 1) if (part.getX(k) === CORE) core += 1;
  return core / 4;
};
