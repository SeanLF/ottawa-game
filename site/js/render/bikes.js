import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';

const PAINTED = '#ffffff';
const BLACK = '#17181b';
const STEEL = '#b9bec4';

export function coloured(g, hex) {
  const flat = g.index ? g.toNonIndexed() : g;
  flat.deleteAttribute('uv');
  const c = new THREE.Color(hex);
  const n = flat.attributes.position.count;
  const colours = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colours.set([c.r, c.g, c.b], i * 3);
  flat.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return flat;
}
export const box = (hex, w, h, d, x, y, z) => coloured(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);

function tube(hex, from, to, radius, sides = 7) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  const middle = a.clone().add(b).multiplyScalar(0.5);
  const g = new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), sides, 1, sides < 5);
  return coloured(g.applyQuaternion(turn).translate(...middle), hex);
}
const ring = (hex, radius, thick, sides, around, z) =>
  coloured(new THREE.TorusGeometry(radius, thick, sides, around).rotateY(Math.PI / 2).translate(0, 0.355, z), hex);

export function bikeGeometry() {
  const guard = (z) =>
    coloured(
      new THREE.TorusGeometry(0.37, 0.016, 4, 12, 2.2)
        .rotateY(Math.PI / 2)
        .rotateX(z > 0 ? -0.9 : 0.3)
        .translate(0, 0.355, z),
      PAINTED,
    );
  const wheel = (z) => [
    ring(BLACK, 0.33, 0.024, 7, 22, z),
    ring(STEEL, 0.302, 0.009, 5, 22, z),
    ...[0, 1, 2, 3, 4].map((k) => {
      const a = (k * Math.PI) / 5;
      const [y, out] = [Math.cos(a) * 0.3, Math.sin(a) * 0.3];
      return tube(STEEL, [0, 0.355 - y, z - out], [0, 0.355 + y, z + out], 0.0035, 4);
    }),
    guard(z),
  ];
  return mergeGeometries([
    ...wheel(0.58),
    ...wheel(-0.58),
    tube(PAINTED, [0, 0.74, -0.32], [0, 0.82, 0.4], 0.022),
    tube(PAINTED, [0, 0.34, -0.13], [0, 0.82, 0.42], 0.026),
    tube(PAINTED, [0, 0.34, -0.14], [0, 0.9, -0.28], 0.022),
    tube(PAINTED, [0, 0.35, -0.13], [0, 0.35, -0.59], 0.014),
    tube(STEEL, [0, 0.355, 0.58], [0, 1.02, 0.38], 0.018),
    ...[-1, 1].flatMap((side) => [
      tube(STEEL, [0, 1.02, 0.38], [side * 0.22, 1.08, 0.33], 0.013),
      tube(STEEL, [side * 0.22, 1.08, 0.33], [side * 0.25, 1.075, 0.23], 0.013),
      tube(BLACK, [side * 0.25, 1.075, 0.25], [side * 0.255, 1.07, 0.13], 0.019),
    ]),
    box('#5a3a22', 0.15, 0.06, 0.27, 0, 0.92, -0.28),
    box('#8a6238', 0.36, 0.2, 0.28, 0, 0.88, 0.68),
    box(STEEL, 0.03, 0.34, 0.03, 0.07, 0.34, -0.145),
    coloured(new THREE.SphereGeometry(0.03, 6, 5).translate(0, 0.82, -0.38), '#ff2a20'),
  ]);
}

export const farBikeGeometry = () =>
  mergeGeometries([
    ring(BLACK, 0.325, 0.03, 3, 10, 0.58),
    ring(BLACK, 0.325, 0.03, 3, 10, -0.58),
    tube(PAINTED, [0, 0.74, -0.32], [0, 0.82, 0.4], 0.03, 3),
    tube(PAINTED, [0, 0.34, -0.13], [0, 0.82, 0.42], 0.032, 3),
    tube(PAINTED, [0, 0.35, -0.58], [0, 0.9, -0.28], 0.026, 3),
    tube(STEEL, [0, 0.355, 0.58], [0, 1.04, 0.36], 0.024, 3),
    tube(STEEL, [-0.25, 1.07, 0.24], [0.25, 1.07, 0.24], 0.022, 3),
    box('#8a6238', 0.36, 0.2, 0.28, 0, 0.88, 0.68),
    box('#5a3a22', 0.15, 0.06, 0.27, 0, 0.92, -0.28),
  ]);

export function boxGeometry() {
  const wheel = (x) =>
    coloured(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 14).rotateZ(Math.PI / 2).translate(x, 0.2, 1.55), BLACK);
  return mergeGeometries([
    box('#b98a52', 0.66, 0.04, 0.95, 0, 0.36, 1.3),
    ...[-0.33, 0.33].map((x) => box('#a87843', 0.035, 0.46, 0.95, x, 0.58, 1.3)),
    ...[0.83, 1.77].map((z) => box('#c79a62', 0.66, 0.46, 0.035, 0, 0.58, z)),
    box('#1c4f46', 0.52, 0.26, 0.6, 0.02, 0.62, 1.32),
    wheel(-0.3),
    wheel(0.3),
    box('#2a2c30', 0.05, 0.05, 0.7, 0, 0.32, 0.75),
  ]);
}
