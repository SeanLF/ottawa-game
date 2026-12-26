import { BufferAttribute, type BufferGeometry, Color, ExtrudeGeometry, Path, Shape as Outline } from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import type { Shape } from "./stock.ts";

type Spot = readonly [x: number, y: number];
export const HIGH = 2.4;
const DEEP = 0.5, WHITE = "#f3f2ee", RED = "#c4232c", PAINT = 0, CREASE = 0.6, hue = new Color();
const inked = (code: string, look: number): number[] => { const { r, g, b } = hue.set(code).convertLinearToSRGB(); return [r, g, b, (look * 16 + 8) / 255]; };
const outline = (rim: readonly Spot[], ...holes: (readonly Spot[])[]): Outline => {
  const own = new Outline(), draw = <T extends Path>(path: T, spots: readonly Spot[]): T => { spots.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y))); path.closePath(); return path; };
  draw(own, rim);
  own.holes = holes.map((h) => draw(new Path(), h));
  return own;
};
const ring = (outer: number, inner: number): Outline => {
  const own = new Outline().absarc(0, outer, outer, 0, Math.PI * 2, false);
  own.holes = [new Path().absarc(0, outer, inner, 0, Math.PI * 2, true)];
  return own;
};
const LETTERS: Record<string, Outline> = {
  letter_o: ring(HIGH / 2, 0.8),
  letter_t: outline([[-0.22, 0], [0.22, 0], [0.22, 1.98], [0.75, 1.98], [0.75, HIGH], [-0.75, HIGH], [-0.75, 1.98], [-0.22, 1.98]]),
  letter_a: outline([[-0.975, 0], [-0.475, 0], [-0.339, 0.45], [0.339, 0.45], [0.475, 0], [0.975, 0], [0.25, HIGH], [-0.25, HIGH]], [[-0.218, 0.85], [0, 1.573], [0.218, 0.85]]),
  letter_w: outline([[-0.88, 0], [-0.44, 0], [0, 1.25], [0.44, 0], [0.88, 0], [1.375, HIGH], [0.9, HIGH], [0.64, 1.05], [0.2, HIGH], [-0.2, HIGH], [-0.64, 1.05], [-0.9, HIGH], [-1.375, HIGH]]),
};
const cut = (letter: Outline, curveSegments: number): BufferGeometry => {
  const raw = new ExtrudeGeometry(letter, { depth: DEEP, bevelEnabled: false, curveSegments }), sides = raw.groups.map(({ start, count, materialIndex }) => ({ start, end: start + count, tone: inked(materialIndex ? RED : WHITE, PAINT) }));
  const g = toCreasedNormals(raw.translate(0, 0, -DEEP / 2), CREASE), many = g.getAttribute("position").count, dye = new Float32Array(many * 4);
  for (let k = 0; k < many; k += 1) dye.set(sides.find((s) => k >= s.start && k < s.end)?.tone ?? inked(WHITE, PAINT), k * 4);
  g.clearGroups();
  g.setAttribute("dye", new BufferAttribute(dye, 4));
  g.setIndex(Array.from({ length: many }, (_, k) => k));
  return g;
};
export const forms = (): Map<string, Shape> => new Map(Object.entries(LETTERS).map(([name, letter]) => [name, { near: cut(letter, 28), far: cut(letter, 9) }]));
