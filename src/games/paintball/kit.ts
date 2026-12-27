import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const BLACK = 0x17191b,
  STEEL = 0x4a5156,
  SHELL = 0x2b3135,
  LENS = 0xf0a63c,
  PAINT = 0xffffff;
const toned = (g: THREE.BufferGeometry, tone: number): THREE.BufferGeometry => {
  const own = g.index ? g.toNonIndexed() : g,
    c = new THREE.Color(tone),
    n = own.getAttribute("position").count;
  own.deleteAttribute("uv");
  own.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3),
  );
  return own;
};
const box = (wide: number, high: number, long: number, x: number, y: number, z: number, tone: number, nod = 0) =>
  toned(new THREE.BoxGeometry(wide, high, long).rotateX(nod).translate(x, y, z), tone);
const tube = (r: number, long: number, y: number, z: number, tone: number, thin = r, sides = 14) =>
  toned(new THREE.CylinderGeometry(thin, r, long, sides).rotateX(Math.PI / 2).translate(0, y, z + long / 2), tone);
/** A paintball marker: the grip at the origin, the barrel along z, balls in the hopper on top, air in the bottle behind. */
export const marker = (): THREE.BufferGeometry =>
  mergeGeometries([
    box(0.032, 0.11, 0.045, 0, -0.045, -0.012, BLACK, 0.22),
    box(0.012, 0.012, 0.075, 0, -0.045, 0.045, BLACK),
    box(0.044, 0.062, 0.24, 0, 0.045, 0.06, SHELL),
    box(0.03, 0.02, 0.2, 0, 0.082, 0.06, STEEL),
    tube(0.0145, 0.32, 0.052, 0.175, BLACK),
    tube(0.018, 0.05, 0.052, 0.445, STEEL),
    box(0.028, 0.095, 0.036, 0, -0.032, 0.3, BLACK, -0.12),
    box(0.03, 0.03, 0.18, 0, 0.018, 0.22, SHELL),
    toned(new THREE.SphereGeometry(1, 16, 10).scale(0.05, 0.052, 0.105).translate(0, 0.155, 0.055), SHELL),
    toned(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 10).translate(0, 0.1, 0.085), BLACK),
    toned(new THREE.CapsuleGeometry(0.04, 0.13, 6, 14).rotateX(Math.PI / 2 + 0.16).translate(0, 0.0, -0.17), STEEL),
    box(0.028, 0.03, 0.07, 0, 0.012, -0.075, BLACK),
  ]);
const band = (r: number, from: number, to: number, half: number, tone: number, bulge = 0): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(r, r, to - from, 22, 4, true, -half, half * 2).translate(0, (from + to) / 2, 0),
    p = g.getAttribute("position");
  for (let k = 0; k < p.count; k += 1) {
    const u = (p.getY(k) - from) / (to - from),
      s = 1 + bulge * Math.sin(Math.PI * u);
    p.setX(k, p.getX(k) * s);
    p.setZ(k, p.getZ(k) * s);
  }
  g.computeVertexNormals();
  return toned(g, tone);
};
/** A mask with a wide lens and a strap, on a skull of the size one with the eyes a little below the middle. */
export const mask = (): THREE.BufferGeometry =>
  mergeGeometries([
    band(1.2, -0.72, 0.12, 1.32, LENS, 0.07),
    band(1.23, 0.06, 0.2, 1.42, BLACK, 0),
    band(1.24, -0.86, -0.68, 1.42, BLACK, 0),
    band(1.2, -1.75, -0.82, 1.18, SHELL, 0.1),
    band(1.13, -0.42, -0.14, Math.PI, BLACK, 0),
  ]);
export const pellet = (): THREE.BufferGeometry => toned(new THREE.SphereGeometry(1, 8, 6), PAINT);
