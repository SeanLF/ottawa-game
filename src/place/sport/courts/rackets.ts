import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { paint, rodBetween } from "../../../base/drawing/shape.ts";

const HEAD = { racket: { high: 0.52, tall: 0.165, wide: 0.125 }, paddle: { high: 0.27, tall: 0.13, wide: 0.1 } },
  DARK = 0x23282b,
  GRIP = 0x2f2b28;
const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
export const racket = (): THREE.BufferGeometry => {
  const { high, tall, wide } = HEAD.racket,
    parts = [
      paint(new THREE.TorusGeometry(1, 0.075, 6, 28).scale(wide, tall, 0.13).translate(0, high, 0), DARK),
      paint(rodBetween(v(0, 0), v(0, 0.2), 0.016, { sides: 8 }), GRIP),
      paint(rodBetween(v(0, 0.19), v(0, 0.25), 0.012, { sides: 6 }), DARK),
    ];
  for (const s of [-1, 1])
    parts.push(paint(rodBetween(v(0, 0.24), v(s * wide * 0.62, high - tall * 0.78), 0.009, { sides: 6 }), DARK));
  for (let k = -5; k <= 5; k += 1) {
    const x = k / 6,
      half = Math.sqrt(1 - x * x);
    parts.push(paint(new THREE.BoxGeometry(0.0018, 2 * half * tall, 0.0018).translate(x * wide, high, 0), 0xe6e4da));
  }
  for (let k = -6; k <= 6; k += 1) {
    const y = k / 7,
      half = Math.sqrt(1 - y * y);
    parts.push(
      paint(new THREE.BoxGeometry(2 * half * wide, 0.0018, 0.0018).translate(0, high + y * tall, 0), 0xe6e4da),
    );
  }
  return mergeGeometries(parts);
};
export const paddle = (): THREE.BufferGeometry => {
  const { high, tall, wide } = HEAD.paddle,
    shape = new THREE.Shape(),
    r = 0.045;
  shape
    .moveTo(-wide + r, -tall)
    .lineTo(wide - r, -tall)
    .quadraticCurveTo(wide, -tall, wide, -tall + r)
    .lineTo(wide, tall - r)
    .quadraticCurveTo(wide, tall, wide - r, tall)
    .lineTo(-wide + r, tall)
    .quadraticCurveTo(-wide, tall, -wide, tall - r)
    .lineTo(-wide, -tall + r)
    .quadraticCurveTo(-wide, -tall, -wide + r, -tall);
  const plate = new THREE.ExtrudeGeometry(shape, { depth: 0.013, bevelEnabled: false, curveSegments: 4 }).translate(
    0,
    high,
    -0.0065,
  );
  return mergeGeometries(
    [paint(plate, 0x2c5d73), paint(rodBetween(v(0, 0), v(0, 0.15), 0.016, { sides: 8 }), GRIP)].map((g) =>
      g.index ? g.toNonIndexed() : g,
    ),
  );
};
