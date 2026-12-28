import { BufferAttribute, BufferGeometry, ConeGeometry } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { type builder, DARK, KIND, p3, STEEL } from "./shapes.ts";

type Builder = ReturnType<typeof builder>;

const RIBS = 8,
  R = 0.58,
  EDGE = 0.68,
  TOP = 0.98,
  BEND = 1.3,
  GRIP = "#4a2c18";
const spot = (t: number, turn: number, inset = 0): [number, number, number] => {
  const part = (turn * RIBS) % 1,
    between = 1 - (2 * part - 1) ** 2,
    a = turn * Math.PI * 2,
    reach = ((R * Math.sin(t * BEND)) / Math.sin(BEND)) * (1 - 0.085 * between * t * t),
    dome = EDGE + ((TOP - EDGE) * (Math.cos(t * BEND) - Math.cos(BEND))) / (1 - Math.cos(BEND)),
    sag = between * (0.04 * t ** 4 - 0.024 * Math.sin(Math.PI * t));
  return [Math.cos(a) * reach, dome + sag - inset, Math.sin(a) * reach];
};
const panel = (k: number, rings: number, across: number, under: boolean): BufferGeometry => {
  const at: number[] = [];
  for (let n = 0; n < across; n += 1)
    for (let ring = 0; ring < rings; ring += 1) {
      const [q, r] = [n, n + 1].map((c) => (k + c / across) / RIBS),
        [a, c, d, e] = [
          [ring, q],
          [ring + 1, q],
          [ring + 1, r],
          [ring, r],
        ].map(([t, turn]) => spot(t / rings, turn, under ? 0.004 : 0)),
        faces = ring ? [a, e, d, a, d, c] : [a, d, c];
      at.push(...(under ? faces.reverse() : faces).flat());
    }
  const raw = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(at), 3)),
    g = mergeVertices(raw, 1e-4);
  g.computeVertexNormals();
  return g;
};
const ribs = (b: Builder): void => {
  for (let k = 0; k < RIBS; k += 1) {
    const way = [0, 0.34, 0.67, 1].map((t) => p3(...spot(t, k / RIBS, 0.012)));
    for (let n = 0; n < 3; n += 1) b.tube([way[n], way[n + 1]], 0.0032, STEEL, { sides: 3 });
    b.tube([p3(0, 0.7, 0), p3(...spot(0.55, k / RIBS, 0.016))], 0.0028, STEEL, { sides: 3 });
  }
};
export const umbrella = (b: Builder): void => {
  const [rings, across] = b.fine ? [6, 5] : [2, 2];
  for (let k = 0; k < RIBS; k += 1) {
    b.add(panel(k, rings, across, false), "#ffffff", { kind: KIND.paint });
    b.add(panel(k, rings, across, true), "#c4c4c4", { kind: KIND.paint });
  }
  b.tube([p3(0, -0.02, 0), p3(0, TOP, 0)], 0.0065, STEEL, { sides: 8 });
  b.add(new ConeGeometry(0.011, 0.07, b.fine ? 8 : 4), STEEL, { m: b.at(0, TOP + 0.03, 0) });
  b.tube(
    [p3(0, 0.06, 0), p3(0, -0.05, 0), p3(0, -0.115, 0.004), p3(0, -0.145, 0.034), p3(0, -0.108, 0.064)],
    0.0135,
    GRIP,
  );
  if (!b.fine) return;
  b.tube([p3(0, 0.685, 0), p3(0, 0.715, 0)], 0.014, DARK, { sides: 8 });
  ribs(b);
};
