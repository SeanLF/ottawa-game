import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const tinted = (g: THREE.BufferGeometry, colour: number): THREE.BufferGeometry => {
  const own = g.index ? g.toNonIndexed() : g,
    c = new THREE.Color(colour),
    count = own.getAttribute("position").count,
    rgb = new Float32Array(count * 3);
  for (let k = 0; k < count; k += 1) rgb.set([c.r, c.g, c.b], k * 3);
  own.deleteAttribute("uv");
  return own.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
};
export const soft = (x: number, y: number, z: number, r: number) => new RoundedBoxGeometry(x, y, z, 2, r);
type Ring = readonly [x: number, low: number, high: number, half: number, square?: number];
/** A smooth body through rings along x: each has its lowest and highest point, its half width and how square it is. */
export const hull = (rings: readonly Ring[], tone: number): THREE.BufferGeometry => {
  const round = 28,
    at: number[] = [],
    index: number[] = [];
  for (const [x, low, high, half, square = 0.6] of rings)
    for (let k = 0; k < round; k += 1) {
      const a = (k / round) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a);
      at.push(
        x,
        (low + high) / 2 + ((high - low) / 2) * Math.sign(s) * Math.abs(s) ** square,
        half * Math.sign(c) * Math.abs(c) ** square,
      );
    }
  for (let r = 0; r < rings.length - 1; r += 1)
    for (let k = 0; k < round; k += 1) {
      const a = r * round + k,
        b = r * round + ((k + 1) % round);
      index.push(a, a + round, b, b, a + round, b + round);
    }
  for (const [r, flip] of [
    [0, false],
    [rings.length - 1, true],
  ] as const) {
    const o = at.length / 3,
      [x, low, high] = rings[r];
    at.push(x, (low + high) / 2, 0);
    for (let k = 0; k < round; k += 1) {
      const a = r * round + k,
        b = r * round + ((k + 1) % round);
      index.push(o, flip ? b : a, flip ? a : b);
    }
  }
  const g = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    .setIndex(index);
  g.computeVertexNormals();
  return tinted(g, tone);
};
/** A round bar from one place to another. */
export const rod = (
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  r: number,
  tone: number,
) => {
  const from = new THREE.Vector3(...a),
    way = new THREE.Vector3(...b).sub(from),
    long = way.length();
  return tinted(
    new THREE.CylinderGeometry(r, r, long, 9)
      .translate(0, long / 2, 0)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.divideScalar(long)))
      .translate(...a),
    tone,
  );
};
