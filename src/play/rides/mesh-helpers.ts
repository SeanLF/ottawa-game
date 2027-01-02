import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { paint, rodBetween } from "../../base/drawing/shape.ts";

export const tinted = (g: THREE.BufferGeometry, colour: number): THREE.BufferGeometry => {
  const own = g.index ? g.toNonIndexed() : g;
  own.deleteAttribute("uv");
  return paint(own, colour);
};
export const soft = (x: number, y: number, z: number, r: number) => new RoundedBoxGeometry(x, y, z, 2, r);
type Ring = readonly [x: number, low: number, high: number, half: number, square?: number];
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
export const rod = (
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  r: number,
  tone: number,
) => tinted(rodBetween(a, b, r, { sides: 9 }), tone);
