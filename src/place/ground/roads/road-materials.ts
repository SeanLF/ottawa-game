import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { attribute, min, step, vec3 } from "three/tsl";
import { oneCopy } from "../../../base/drawing/free-after-upload.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { along, facet, ribbons, type Spot } from "../bridges/ribbon-geometry.ts";

interface Tile {
  group: THREE.Group;
}
export const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const glow = new Set(["sheet", "glow"]);
export const fuse = (scene: THREE.Object3D) => {
  const parts: THREE.BufferGeometry[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const from = o.geometry as THREE.BufferGeometry,
      m = o.material as THREE.MeshStandardMaterial,
      n = from.attributes.position.count,
      at = new Float32Array(n * 3),
      up = new Float32Array(n * 3),
      tone = new Float32Array(n * 3),
      v = new THREE.Vector3(),
      turn = new THREE.Matrix3().getNormalMatrix(o.matrixWorld),
      light = glow.has(m.name) ? 1.6 : 1;
    for (let k = 0; k < n; k += 1) {
      v.fromBufferAttribute(from.attributes.position, k)
        .applyMatrix4(o.matrixWorld)
        .toArray(at, k * 3);
      v.fromBufferAttribute(from.attributes.normal, k)
        .applyMatrix3(turn)
        .normalize()
        .toArray(up, k * 3);
      const c = from.attributes.color;
      tone.set(
        [
          m.color.r * (c?.getX(k) ?? 1) * light,
          m.color.g * (c?.getY(k) ?? 1) * light,
          m.color.b * (c?.getZ(k) ?? 1) * light,
        ],
        k * 3,
      );
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(at, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(up, 3));
    g.setAttribute("color", new THREE.BufferAttribute(tone, 3));
    g.setIndex(from.index);
    parts.push(g);
  });
  return mergeGeometries(parts);
};
export const paint = new Surface(
  "piece",
  () => {
    const ink = attribute<"vec3">("color", "vec3") as unknown as ReturnType<typeof vec3>,
      bright = step(0.55, min(ink.r, min(ink.g, ink.b)));
    return {
      look: "piece",
      tone: ink,
      glow: ink
        .mul(vec3(2.6, 1.7, 0.85))
        .mul(bright)
        .mul(now.night) as unknown as ReturnType<typeof vec3>,
    };
  },
  THREE.DoubleSide,
);
const laneMaterial = named(
  "lane",
  new THREE.MeshStandardMaterial({
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
  }),
);
interface Land {
  ground: ArrayLike<number>;
  n: number;
  x0: number;
  y0: number;
  under?: (a: Spot, b: Spot) => ((x: number, y: number) => number | null) | null;
}
const pave = (paths: Float32Array, { ground, n, x0, y0, under }: Land) => {
  const at: number[] = [],
    way: number[] = [],
    index: number[] = [],
    rows = Array.from({ length: paths.length / 10 }, (_, k) => paths.subarray(k * 10, k * 10 + 10));
  ribbons(rows.map(([ax, ay, bx, by, wide]) => ({ a: [ax, ay], b: [bx, by], wide }))).forEach(
    ({ a, b, left, right }, k) => {
      const [, , , , w, kind, s0, s1, z0, z1] = rows[k],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        ex = (b[0] - a[0]) / l,
        ey = (b[1] - a[1]) / l,
        free = Number.isNaN(z0) && Number.isNaN(z1),
        whole: Spot[] = [right[0], right[1], left[1], left[0]];
      const low = free ? under?.(a, b) : null;
      for (const part of free ? along(whole) : [whole]) {
        const o = at.length / 3;
        part.forEach(([x, y], c) => {
          const u = (x - a[0]) * ex + (y - a[1]) * ey,
            z = free ? NaN : [z0, z1, z1, z0][c];
          at.push(x, (Number.isNaN(z) ? (low?.(x, y) ?? facet(ground, n, x - x0, y - y0)) : z + 0.06) + 0.008, -y);
          way.push(((y - a[1]) * ex - (x - a[0]) * ey) / (w / 2), w / 2, s0 + ((s1 - s0) * u) / l, kind);
        });
        for (let c = 2; c < part.length; c += 1) index.push(o, o + c - 1, o + c);
      }
    },
  );
  return { at, way, index };
};
export const street = (tile: Tile, paths: Float32Array, land: Land) => {
  if (!paths.length) return;
  const { at, way, index } = pave(paths, land);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("way", new THREE.Float32BufferAttribute(way, 4));
  g.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      at.map((_, k) => (k % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setIndex(index);
  const m = new THREE.Mesh(oneCopy(g), laneMaterial);
  m.receiveShadow = true;
  m.renderOrder = 3;
  tile.group.add(m);
};
