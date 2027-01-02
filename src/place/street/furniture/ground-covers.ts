import * as THREE from "three";
import { drawnOnce } from "../../../base/asset-loading/compressed-textures.ts";
import { CELL, me, name, uni } from "../../../base/core/runtime-globals.ts";
import { art, FIRST, IRONS, MOTIFS } from "../../../base/drawing/covers-art.ts";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";
import { steam } from "./manhole-steam.ts";

export type Cover = [x: number, y: number, turn: number, sort: number, seed: number];
const TILE = 4;
const SPREAD = 2.6,
  ROUND = 0.66,
  DRAIN = 0.62,
  PLATE = 0.612,
  SEEN = 46,
  MOVED = 4,
  MOST = 600,
  STEP = 0.8;
export const coverMaterial = () => {
  const page = drawnOnce(art(document.createElement("canvas")), {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy: 8,
  });
  const m = named(
    "covers",
    new THREE.MeshStandardMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -8,
    }),
  );
  m.userData.told = { uCovers: { value: page } };
  return m;
};
export const covers = (
  scene: THREE.Scene,
  rows: Record<string, Cover[]>,
  height: (x: number, y: number) => number | null,
) => {
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    marks = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4),
    mesh = new THREE.InstancedMesh(flat.setAttribute("mark", marks), coverMaterial(), MOST);
  mesh.receiveShadow = true;
  mesh.count = 0;
  mesh.visible = false;
  mesh.renderOrder = 2;
  mesh.name = "covers";
  scene.add(mesh);
  const up = new THREE.Vector3(),
    ahead = new THREE.Vector3(),
    side = new THREE.Vector3(),
    own = new THREE.Matrix4();
  const breath = steam(scene, height);
  let last = { x: 1e9, y: 1e9, cold: false },
    late = true;
  const lay = ([x, y, turn, sort, seed]: Cover, k: number): boolean => {
    const z = height(x, y),
      e = height(x + STEP, y),
      w = height(x - STEP, y),
      n = height(x, y + STEP),
      s = height(x, y - STEP);
    if (z === null || e === null || w === null || n === null || s === null) return false;
    up.set((w - e) / (2 * STEP), 1, (n - s) / (2 * STEP)).normalize();
    side
      .set(Math.cos(turn), 0, -Math.sin(turn))
      .addScaledVector(up, -(Math.cos(turn) * up.x - Math.sin(turn) * up.z))
      .normalize();
    ahead.crossVectors(side, up);
    const wide = sort & TILE ? PLATE : (sort & 1 ? DRAIN : ROUND) * SPREAD;
    own
      .makeBasis(side.multiplyScalar(wide), up, ahead.multiplyScalar(wide))
      .setPosition(x, z + 0.012, -y)
      .toArray(mesh.instanceMatrix.array, k * 16);
    marks.setXYZW(k, seed % IRONS, FIRST + (Math.floor(seed / 7) % MOTIFS), sort, (seed % 97) / 97);
    return true;
  };
  return {
    step: (): void => {
      const cold = uni.uSeason.value.x > 0.5;
      if (!late && cold === last.cold && Math.hypot(me.x - last.x, me.y - last.y) < MOVED) return;
      last = { x: me.x, y: me.y, cold };
      late = false;
      const a = Math.floor(me.x / CELL),
        b = Math.floor(me.y / CELL),
        near: Cover[] = [];
      for (let i = a - 1; i <= a + 1; i += 1)
        for (let j = b - 1; j <= b + 1; j += 1)
          for (const c of rows[name(i, j)] ?? []) if (Math.hypot(c[0] - me.x, c[1] - me.y) < SEEN + MOVED) near.push(c);
      let k = 0;
      for (const c of near) {
        if (k === MOST) break;
        if (lay(c, k)) k += 1;
        else late = true;
      }
      mesh.count = k;
      mesh.visible = k > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = null;
      marks.needsUpdate = true;
      breath(near);
    },
    mesh,
  };
};
