import * as THREE from "three";
import type { Company } from "../bodies";
import { patch, uni } from "../core";
import { boot, HIGH } from "../rides/boot";
import type { Clip, Spot } from "./goers";

/** Where a foot stands in a frame of a skating act: its sole and its turn as x, y, z, w. */
export type Foot = readonly [x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number];
export type Feet = Record<string, Record<string, [Foot, Foot][]>>;
/** Skating boots for people of the crowd, on blades or on wheels. */
export const shod = async (scene: THREE.Scene, folk: Company, paved: boolean, most: number) => {
  const feet: Feet = await fetch("/models/folk/shod-1.json").then((r) => { if (!r.ok) throw new Error(`shod-1.json ${r.status}`); return r.json(); });
  const mesh = new THREE.InstancedMesh(boot(paved), patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), "shod", "", "", "", { color_fragment: "ploughed = 1.0;" }), most * 2);
  Object.assign(mesh, { name: paved ? "folk wheels" : "folk blades", frustumCulled: false, count: 0, visible: false, receiveShadow: true });
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  const root = new THREE.Matrix4(), place = new THREE.Matrix4(), turn = new THREE.Quaternion(), next = new THREE.Quaternion(), at = new THREE.Vector3(), size = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  return {
    begin: (): void => { folk.begin(); mesh.count = 0; mesh.visible = false; },
    put: (kind: number, name: string, { x, y, z, face }: Omit<Spot, "rise">, tall: number, act: Clip, seed: number): void => {
      const rows = feet[folk.list[kind].id.replace(/_\d+$/, "")][name], f = uni.uT.value * act[2] + act[3], low = Math.floor(f), part = f - low, a = rows[low % rows.length], b = rows[(low + 1) % rows.length];
      folk.put(kind, x, y, z + HIGH, face, tall, act, seed);
      if (mesh.count + 2 > most * 2) return;
      root.compose(at.set(x, z + HIGH, -y), turn.setFromAxisAngle(up, face + Math.PI / 2), size.setScalar(tall));
      for (const side of [0, 1]) {
        const p = a[side], q = b[side];
        turn.set(p[3], p[4], p[5], p[6]).slerp(next.set(q[3], q[4], q[5], q[6]), part);
        mesh.setMatrixAt(mesh.count, place.compose(at.set(p[0] + (q[0] - p[0]) * part, p[1] + (q[1] - p[1]) * part, p[2] + (q[2] - p[2]) * part), turn, one).premultiply(root));
        mesh.count += 1;
      }
      mesh.visible = true;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
};
