import { atan, attribute, float, floor, fract, length, mix, mod, smoothstep, uv, varying } from "three/tsl";
import * as THREE from "three/webgpu";
import { sineNode } from "../../../base/core/hash-noise.ts";
import type { Triple } from "./gun-state.ts";

const MOST = 64,
  OFF = 0.006;
export interface Bearer {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  gone?: () => boolean;
}
export const marks = (scene: THREE.Scene) => {
  const sheet = new THREE.PlaneGeometry(1, 1),
    tint = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4),
    spot2 = varying(uv().mul(2).sub(1)),
    shade = varying(attribute<"vec4">("tint", "vec4")),
    a = atan(spot2.y, spot2.x).div(6.2831853).mul(9),
    i = floor(a),
    f = fract(a),
    ridge = sineNode(mod(i, 9).mul(78.233).add(shade.a.mul(41.7))),
    nextRidge = sineNode(mod(i.add(1), 9).mul(78.233).add(shade.a.mul(41.7))),
    torn = mix(ridge, nextRidge, f.mul(f).mul(float(3).sub(f.mul(2)))),
    r = length(spot2).div(torn.mul(0.38).add(0.62)),
    hole = float(1).sub(smoothstep(0.32, 0.42, r)),
    chip = float(1).sub(smoothstep(0.82, 1.0, r)),
    paint = new THREE.MeshBasicNodeMaterial();
  Object.assign(paint, {
    transparent: true,
    depthWrite: false,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -24,
    colorNode: mix(shade.rgb.mul(1.9).add(0.08), shade.rgb, hole),
    opacityNode: chip.mul(float(0.5).add(hole.mul(0.45))),
    maskNode: chip.greaterThanEqual(0.01),
  });
  const all = new THREE.InstancedMesh(sheet, paint, MOST),
    m = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    roll = new THREE.Quaternion(),
    spot = new THREE.Vector3(),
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
  all.visible = false;
  all.renderOrder = 3;
  scene.add(all);
  const lay = (k: number, [x, y, z]: Triple, [nx, ny, nz]: Triple, wide: number, spin: number): void => {
    out.set(nx, nz, -ny).normalize();
    m.compose(
      spot.set(x, z, -y).addScaledVector(out, OFF),
      turn.setFromUnitVectors(FRONT, out).multiply(roll.setFromAxisAngle(FRONT, spin)),
      size.setScalar(wide),
    );
    all.setMatrixAt(k, m);
    all.boundingSphere = null;
    all.instanceMatrix.needsUpdate = true;
  };
  return {
    put: (place: Triple, normal: Triple, wide: number, [r, g, b]: Triple, to: Bearer | null = null, slow = 0): void => {
      if (wide <= 0) return;
      const k = next,
        spin = Math.random() * 6.28,
        old = tied.findIndex((t) => t.k === k);
      next = (next + 1) % MOST;
      all.count = Math.max(all.count, k + 1);
      all.visible = all.count > 0;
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
