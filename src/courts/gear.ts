import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const HEAD = { racket: { high: 0.52, tall: 0.165, wide: 0.125 }, paddle: { high: 0.27, tall: 0.13, wide: 0.1 } },
  DARK = 0x23282b,
  GRIP = 0x2f2b28;
const toned = (g: THREE.BufferGeometry, tone: number): THREE.BufferGeometry => {
  const c = new THREE.Color(tone),
    n = g.getAttribute("position").count;
  g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  return g;
};
const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, tone: number, sides = 6): THREE.BufferGeometry => {
  const way = b.clone().sub(a),
    long = way.length();
  return toned(
    new THREE.CylinderGeometry(r, r, long, sides)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()))
      .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2),
    tone,
  );
};
const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
/** A racket with the end of its handle at the origin, its head up and its strings across z. */
export const racket = (): THREE.BufferGeometry => {
  const { high, tall, wide } = HEAD.racket,
    parts = [
      toned(new THREE.TorusGeometry(1, 0.075, 6, 28).scale(wide, tall, 0.13).translate(0, high, 0), DARK),
      rod(v(0, 0), v(0, 0.2), 0.016, GRIP, 8),
      rod(v(0, 0.19), v(0, 0.25), 0.012, DARK),
    ];
  for (const s of [-1, 1]) parts.push(rod(v(0, 0.24), v(s * wide * 0.62, high - tall * 0.78), 0.009, DARK));
  for (let k = -5; k <= 5; k += 1) {
    const x = k / 6,
      half = Math.sqrt(1 - x * x);
    parts.push(toned(new THREE.BoxGeometry(0.0018, 2 * half * tall, 0.0018).translate(x * wide, high, 0), 0xe6e4da));
  }
  for (let k = -6; k <= 6; k += 1) {
    const y = k / 7,
      half = Math.sqrt(1 - y * y);
    parts.push(
      toned(new THREE.BoxGeometry(2 * half * wide, 0.0018, 0.0018).translate(0, high + y * tall, 0), 0xe6e4da),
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
    [toned(plate, 0x2c5d73), rod(v(0, 0), v(0, 0.15), 0.016, GRIP, 8)].map((g) => (g.index ? g.toNonIndexed() : g)),
  );
};
