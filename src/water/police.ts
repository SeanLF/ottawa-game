import * as THREE from "three";
import { LEAF } from "../taking/livery.ts";
import { box, hull, quad, type Shape, type Tone } from "./boats";

/** How deep it lies in the water, and where its two lights are: ahead, up and to the right. */
export const DEEP = 0.2,
  LAMPS: [number, number, number][] = [
    [-1.95, 2.02, -0.32],
    [-1.95, 2.02, 0.32],
  ];
const NAVY: Tone = [0.012, 0.03, 0.095],
  YELLOW: Tone = [0.72, 0.4, 0.02],
  GREY: Tone = [0.2, 0.21, 0.23],
  COAL: Tone = [0.02, 0.022, 0.026],
  GLASS: Tone = [0.12, 0.17, 0.2],
  SIDES = 8,
  ROUND = 0.27;
/** One inflated side, from the stern to the bow, with a yellow stripe under the letters. */
const tube = (h: Shape, side: number): void => {
  const line = [-2.75, -1.5, -0.25, ...Array.from({ length: 10 }, (_, k) => k)].map(
    (v, n): [number, number, number] => {
      if (n < 3) return [v, side * 0.83, 0.42];
      const a = (v / 9) * (Math.PI / 2),
        t = Math.sin(a) ** 0.85;
      return [1 + 1.85 * t, side * 0.83 * Math.cos(a), 0.42 + 0.3 * t ** 2];
    },
  );
  const rings = line.map(([x, y, z], k) => {
    const [ax, ay] = line[Math.max(0, k - 1)],
      [bx, by] = line[Math.min(line.length - 1, k + 1)],
      l = Math.hypot(bx - ax, by - ay) || 1,
      bow = k === line.length - 1,
      nx = bow ? 1 : (-(by - ay) / l) * side,
      ny = bow ? 0 : ((bx - ax) / l) * side,
      r = k === 0 ? ROUND * 0.7 : ROUND;
    return Array.from({ length: SIDES }, (_, j): [number, number, number] => {
      const a = ((j - 0.5) / SIDES) * 2 * Math.PI;
      return [x + nx * Math.cos(a) * r, y + ny * Math.cos(a) * r, z + Math.sin(a) * r];
    });
  });
  for (let k = 1; k < rings.length; k += 1)
    for (let j = 0; j < SIDES; j += 1)
      quad(
        h,
        [rings[k - 1][j], rings[k][j], rings[k][(j + 1) % SIDES], rings[k - 1][(j + 1) % SIDES]],
        j === SIDES - 1 ? YELLOW : NAVY,
      );
  quad(h, rings[0], NAVY);
};
/** The open boat of the police, from its keel up. */
export const cutter = (h: Shape): void => {
  hull(h, { long: 5.3, wide: 1.6, deep: 0.38, lift: 0.22, blunt: 0.8, full: 3 }, COAL, GREY, COAL);
  tube(h, 1);
  tube(h, -1);
  box(h, [-2.6, -0.62, 0.2], [1.7, 0.62, 0.25], GREY);
  box(h, [1.7, -0.5, 0.2], [2.15, 0.5, 0.25], GREY);
  box(h, [2.15, -0.3, 0.2], [2.5, 0.3, 0.25], GREY);
  box(h, [-0.12, -0.34, 0.25], [0.3, 0.34, 0.88], NAVY);
  quad(
    h,
    [
      [0.28, -0.34, 0.88],
      [0.28, 0.34, 0.88],
      [0.14, 0.31, 1.08],
      [0.14, -0.31, 1.08],
    ],
    GLASS,
  );
  box(h, [-1.02, -0.24, 0.25], [-0.56, 0.24, 0.7], COAL);
  box(h, [0.86, -0.4, 0.25], [1.22, 0.4, 0.6], COAL);
  for (const s of [-1, 1]) box(h, [-1.99, s * 0.72 - 0.03, 0.4], [-1.93, s * 0.72 + 0.03, 1.92], COAL);
  box(h, [-2.03, -0.75, 1.88], [-1.89, 0.75, 1.95], COAL);
  box(h, [-2.02, -0.46, 1.95], [-1.9, -0.16, 2.06], [0.03, 0.07, 0.6]);
  box(h, [-2.02, 0.16, 1.95], [-1.9, 0.46, 2.06], [0.6, 0.02, 0.02]);
  box(h, [-3.15, -0.19, 0.55], [-2.68, 0.19, 1.12], COAL);
  box(h, [-3.02, -0.07, -0.3], [-2.84, 0.07, 0.55], COAL);
};
/** The word and a plain maple leaf, for both sides. */
export const letters = (): THREE.Mesh => {
  const c = document.createElement("canvas"),
    g = c.getContext("2d"),
    high = 96,
    long = 640;
  c.width = long;
  c.height = high;
  if (g) {
    const s = 78 / 19,
      half = LEAF.map(([a, b]) => [a * s, (11.5 - b) * s] as const),
      path = new Path2D();
    [...half, ...[...half].reverse().map(([a, b]) => [-a, b] as const)].forEach(([a, b], k) => {
      if (k) path.lineTo(a + 52, b + high / 2);
      else path.moveTo(a + 52, b + high / 2);
    });
    g.fillStyle = "#d8232a";
    g.fill(path);
    g.fillStyle = "#ffffff";
    g.font = "700 88px system-ui, sans-serif";
    g.textBaseline = "middle";
    g.letterSpacing = "14px";
    g.fillText("POLICE", 122, high / 2 + 5);
  }
  const map = new THREE.CanvasTexture(c),
    wide = 1.42,
    tall = (wide * high) / long,
    y = 0.83 + ROUND * Math.cos(Math.PI / SIDES) + 0.006,
    all = new THREE.PlaneGeometry(wide, tall).translate(-0.7, 0.42, y).toNonIndexed(),
    other = new THREE.PlaneGeometry(wide, tall).rotateY(Math.PI).translate(-0.7, 0.42, -y).toNonIndexed(),
    both = new THREE.BufferGeometry();
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  for (const name of ["position", "normal", "uv"])
    both.setAttribute(
      name,
      new THREE.Float32BufferAttribute(
        [...all.getAttribute(name).array, ...other.getAttribute(name).array],
        name === "uv" ? 2 : 3,
      ),
    );
  return new THREE.Mesh(
    both,
    new THREE.MeshStandardMaterial({
      map,
      transparent: true,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
};
