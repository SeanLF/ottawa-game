import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Path,
  PlaneGeometry,
  Shape as Outline,
} from "three";
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { curve, tube } from "../parts/maman.mjs";

export type Spot = readonly [x: number, y: number];
export type Bead = readonly [x: number, y: number, z: number, r: number];
export const PAINT = 0,
  WOOD = 1,
  CLOTH = 3,
  GLOW = 6;
const PRINT = 11,
  /** Lit softly at night, like the face of a sign. */ LIT = 14,
  CREASE = 0.6;
const hue = new Color(),
  THIN = 0.012;
const inked = (code: string, look: number): number[] => {
  const { r, g, b } = hue.set(code).convertLinearToSRGB();
  return [r, g, b, (look * 16 + 8) / 255];
};
export const outline = (rim: readonly Spot[], ...holes: (readonly Spot[])[]): Outline => {
  const own = new Outline(),
    draw = <T extends Path>(path: T, spots: readonly Spot[]): T => {
      spots.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));
      path.closePath();
      return path;
    };
  draw(own, rim);
  own.holes = holes.map((h) => draw(new Path(), h));
  return own;
};
const dyed = (g: BufferGeometry, code: string, look: number): BufferGeometry => {
  const many = g.getAttribute("position").count,
    tone = inked(code, look);
  g.clearGroups();
  g.setAttribute(
    "dye",
    new BufferAttribute(
      Float32Array.from({ length: many * 4 }, (_, k) => tone[k % 4]),
      4,
    ),
  );
  if (!g.index) g.setIndex(Array.from({ length: many }, (_, k) => k));
  return g;
};
export const painted = (g: BufferGeometry, code: string, look = PAINT): BufferGeometry => {
  g.computeBoundingBox();
  const box = g.boundingBox,
    at = g.getAttribute("position"),
    long = box ? [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z] : [1, 0, 0],
    grain = long.indexOf(Math.max(...long)),
    others = [0, 1, 2].filter((q) => q !== grain),
    uv = new Float32Array(at.count * 2);
  for (let k = 0; k < at.count; k += 1)
    uv.set([at.getComponent(k, grain), at.getComponent(k, others[0]) + at.getComponent(k, others[1])], k * 2);
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  return dyed(g, code, look);
};
export const block = (
  [wide, high, deep]: readonly [number, number, number],
  [x, y, z]: readonly [number, number, number],
  code: string,
  look = PAINT,
  [tip, turn, lean]: readonly [number, number, number] = [0, 0, 0],
): BufferGeometry =>
  painted(new BoxGeometry(wide, high, deep).rotateZ(lean).rotateX(tip).rotateY(turn).translate(x, y, z), code, look);
export const disc = (r: number, high: number, code: string, fine: boolean): BufferGeometry =>
  painted(new CylinderGeometry(r, r, high, fine ? 32 : 10).translate(0, high / 2, 0), code);
export const sheet = (
  rim: readonly Spot[],
  deep: number,
  front: number,
  code: string,
  look = PAINT,
  ...holes: (readonly Spot[])[]
): BufferGeometry =>
  painted(
    new ExtrudeGeometry(outline(rim, ...holes), { depth: deep, bevelEnabled: false }).translate(0, 0, front - deep),
    code,
    look,
  );
export const plate = (wide: number, high: number, code: string): BufferGeometry =>
  dyed(new PlaneGeometry(wide, high), code, PRINT);
const past = ([x, y, z, r]: Bead, [u, v, w]: Bead, far: number, share: number): Bead => {
  const long = Math.hypot(x - u, y - v, z - w) || 1,
    k = (r * far) / long;
  return [x + (x - u) * k, y + (y - v) * k, z + (z - w) * k, r * share];
};
export const limb = (beads: readonly Bead[], code: string, fine: boolean, look = PAINT, sides = 12): BufferGeometry => {
  const [first, second] = beads,
    [before, last] = beads.slice(-2),
    path = [
      past(first, second, 0.95, 0.2),
      past(first, second, 0.6, 0.78),
      ...beads,
      past(last, before, 0.6, 0.78),
      past(last, before, 0.95, 0.2),
    ],
    { at, up, index } = tube(
      (curve(path, fine ? 3 : 1) as number[][]).map(([x, y, z, r]) => [x, y, z, Math.max(THIN, r)]),
      fine ? sides : 6,
    ),
    g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array((at as number[][]).flat()), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array((up as number[][]).flat()), 3));
  return painted(g.setIndex(index as number[]), code, look);
};
export const joined = (list: BufferGeometry[]): BufferGeometry => mergeGeometries(list);
export const cut = (
  letter: Outline,
  deep: number,
  curveSegments: number,
  face: string,
  side: string,
): BufferGeometry => {
  const raw = new ExtrudeGeometry(letter, { depth: deep, bevelEnabled: false, curveSegments }),
    parts = raw.groups.map(({ start, count, materialIndex }) => ({
      start,
      end: start + count,
      tone: materialIndex ? inked(side, PAINT) : inked(face, LIT),
    })),
    g = dyed(toCreasedNormals(raw.translate(0, 0, -deep / 2), CREASE), face, PAINT),
    dye = g.getAttribute("dye");
  for (const { start, end, tone } of parts)
    for (let k = start; k < end; k += 1) dye.setXYZW(k, tone[0], tone[1], tone[2], tone[3]);
  return g;
};
