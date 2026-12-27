import * as THREE from "three";
import type { Triple } from "./gun";

const MOST = 64,
  OFF = 0.006;
/** What a mark sticks to when that moves on or falls: a car or a thing of the street, by its place and its way. */
export interface Bearer {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  gone?: () => boolean;
}
/** Marks that stay where something was hit; the oldest goes when there are too many. Places are east, north, up. */
export const marks = (scene: THREE.Scene) => {
  const sheet = new THREE.PlaneGeometry(1, 1),
    paint = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -24,
      vertexShader:
        "attribute vec4 tint; varying vec2 at; varying vec4 vTint; void main() { at = uv * 2.0 - 1.0; vTint = tint; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec2 at; varying vec4 vTint; float h(float n) { return fract(sin(n * 78.233 + vTint.a * 41.7) * 43758.5453); }
void main() { float a = atan(at.y, at.x) / 6.2831853 * 9.0, i = floor(a), f = fract(a); float torn = mix(h(mod(i, 9.0)), h(mod(i + 1.0, 9.0)), f * f * (3.0 - 2.0 * f)), r = length(at) / (0.62 + 0.38 * torn), hole = 1.0 - smoothstep(0.32, 0.42, r), chip = 1.0 - smoothstep(0.82, 1.0, r);
if (chip < 0.01) discard; gl_FragColor = vec4(mix(vTint.rgb * 1.9 + 0.08, vTint.rgb, hole), chip * (0.5 + 0.45 * hole)); }`,
    }),
    all = new THREE.InstancedMesh(sheet, paint, MOST),
    tint = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4),
    m = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    roll = new THREE.Quaternion(),
    at = new THREE.Vector3(),
    out = new THREE.Vector3(),
    size = new THREE.Vector3(),
    FRONT = new THREE.Vector3(0, 0, 1);
  const tied: {
    k: number;
    to: Bearer;
    place: [number, number, number];
    way: [number, number, number];
    wide: number;
    spin: number;
  }[] = [];
  const grows: { k: number; place: Triple; normal: Triple; wide: number; spin: number; slow: number; since: number }[] =
    [];
  let next = 0;
  sheet.setAttribute("tint", tint);
  all.count = 0;
  all.frustumCulled = false;
  all.renderOrder = 3;
  scene.add(all);
  const lay = (k: number, [x, y, z]: Triple, [nx, ny, nz]: Triple, wide: number, spin: number): void => {
    out.set(nx, nz, -ny).normalize();
    m.compose(
      at.set(x, z, -y).addScaledVector(out, OFF),
      turn.setFromUnitVectors(FRONT, out).multiply(roll.setFromAxisAngle(FRONT, spin)),
      size.setScalar(wide),
    );
    all.setMatrixAt(k, m);
    all.instanceMatrix.needsUpdate = true;
  };
  return {
    all,
    put: (
      place: Triple,
      normal: Triple,
      wide: number,
      [r, g, b]: Triple,
      to: Bearer | null = null,
      /** Seconds until it is as wide as that. */ slow = 0,
    ): void => {
      if (wide <= 0) return;
      const k = next,
        spin = Math.random() * 6.28,
        old = tied.findIndex((t) => t.k === k);
      next = (next + 1) % MOST;
      all.count = Math.max(all.count, k + 1);
      if (old >= 0) tied.splice(old, 1);
      tint.setXYZW(k, r, g, b, Math.random());
      tint.needsUpdate = true;
      const grew = grows.findIndex((o) => o.k === k);
      if (grew >= 0) grows.splice(grew, 1);
      if (slow) grows.push({ k, place, normal, wide, spin, slow, since: -1 });
      lay(k, place, normal, slow ? 0 : wide, spin);
      if (to) {
        const x = place[0] - to.x,
          y = place[1] - to.y;
        tied.push({
          k,
          to,
          place: [x * to.dx + y * to.dy, y * to.dx - x * to.dy, place[2] - to.z],
          way: [normal[0] * to.dx + normal[1] * to.dy, normal[1] * to.dx - normal[0] * to.dy, normal[2]],
          wide,
          spin,
        });
      }
    },
    /** What spreads, by the clock of the page. */
    spread: (t: number): void => {
      for (let q = grows.length - 1; q >= 0; q -= 1) {
        const o = grows[q];
        if (o.since < 0) o.since = t;
        const share = Math.min(1, (t - o.since) / o.slow);
        lay(o.k, o.place, o.normal, o.wide * (0.15 + 0.85 * Math.sqrt(share)), o.spin);
        if (share >= 1) grows.splice(q, 1);
      }
    },
    step: (gone: (to: Bearer) => boolean): void => {
      for (let q = tied.length - 1; q >= 0; q -= 1) {
        const {
            k,
            to,
            place: [a, l, up],
            way: [na, nl, nz],
            wide,
            spin,
          } = tied[q],
          left = gone(to);
        lay(
          k,
          [to.x + a * to.dx - l * to.dy, to.y + a * to.dy + l * to.dx, to.z + up],
          [na * to.dx - nl * to.dy, na * to.dy + nl * to.dx, nz],
          left ? 0 : wide,
          spin,
        );
        if (left) tied.splice(q, 1);
      }
    },
    stow: (): void => {
      scene.remove(all);
      sheet.dispose();
      paint.dispose();
      all.dispose();
    },
  };
};
