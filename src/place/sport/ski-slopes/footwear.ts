import * as THREE from "three";
import { json } from "../../../base/core/fetch.ts";
import { chance } from "../../../base/core/hash-noise.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { drawnHigh, edgeOn } from "../../../base/drawing/screen-size-limits.ts";
import type { Company } from "../../../life/people/instanced-people.ts";

import table from "../../../life/people/riders.json" with { type: "json" };
import { chosen } from "../../../life/traffic/cyclists.ts";
import { shellOf, skulls } from "../../../play/player/helmet.ts";
import { boot, HIGH } from "../../../play/rides/skate-boots.ts";
import type { Clip, Spot } from "./trail-users.ts";

export type Joint = readonly [x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number];
type Rows = Record<string, Record<string, [left: Joint, right: Joint, head: Joint][]>>;
const CAPPED = 0.65,
  SHOE = 0.3;
export const shod = async (scene: THREE.Scene, folk: Company, paved: boolean, most: number) => {
  const [rows, shell, people] = await Promise.all([
    json<Rows>("/models/folk/shod-2.json"),
    paved ? shellOf("bowl") : null,
    paved ? skulls() : null,
  ]);
  const look = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  const many = (g: THREE.BufferGeometry, name: string, room: number): THREE.InstancedMesh => {
    const m = new THREE.InstancedMesh(g, look, room);
    Object.assign(m, { name, count: 0, visible: false, receiveShadow: true });
    scene.add(m);
    return m;
  };
  const boots = many(boot(paved), paved ? "folk wheels" : "folk blades", most * 2),
    caps = shell && many(shell, "folk helmets", most),
    all = caps ? [boots, caps] : [boots];
  const root = new THREE.Matrix4(),
    place = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    next = new THREE.Quaternion(),
    at = new THREE.Vector3(),
    size = new THREE.Vector3(),
    middle = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1),
    up = new THREE.Vector3(0, 1, 0),
    tone = new THREE.Color();
  const joint = (p: Joint, q: Joint, part: number): void => {
    turn.set(p[3], p[4], p[5], p[6]).slerp(next.set(q[3], q[4], q[5], q[6]), part);
    at.set(p[0] + (q[0] - p[0]) * part, p[1] + (q[1] - p[1]) * part, p[2] + (q[2] - p[2]) * part);
  };
  return {
    begin: (): void => {
      folk.begin();
      for (const m of all) {
        m.count = 0;
        m.visible = false;
      }
    },
    put: (
      kind: number,
      name: string,
      { x, y, z, face }: Omit<Spot, "rise">,
      tall: number,
      act: Clip,
      seed: number,
    ): void => {
      const { id } = folk.list[kind],
        own = rows[id.replace(/_\d+$/, "")][name],
        f = uni.uT.value * act[2] + act[3],
        low = Math.floor(f),
        part = f - low,
        a = own[low % own.length],
        b = own[(low + 1) % own.length],
        skull = people?.[id]?.skull,
        capped = Boolean(caps && skull) && !table.covered.includes(id) && chance(seed, 30) < CAPPED;
      root.compose(at.set(x, z + HIGH, -y), turn.setFromAxisAngle(up, face + Math.PI / 2), size.setScalar(tall));
      folk.set(kind, x, y, root, act, seed, capped);
      if (boots.count + 2 > most * 2 || edgeOn(SHOE, Math.hypot(x - me.x, y - me.y), drawnHigh()) < 1) return;
      for (const side of [0, 1]) {
        joint(a[side], b[side], part);
        boots.setMatrixAt(boots.count, place.compose(at, turn, one).premultiply(root));
        boots.count += 1;
      }
      if (caps && skull && capped) {
        joint(a[2], b[2], part);
        caps.setMatrixAt(
          caps.count,
          place
            .compose(middle.fromArray(skull.at).applyQuaternion(turn).add(at), turn, size.fromArray(skull.size))
            .premultiply(root),
        );
        caps.setColorAt(caps.count, tone.set(chosen(table.shells, chance(seed, 31))));
        caps.count += 1;
        if (caps.instanceColor) caps.instanceColor.needsUpdate = true;
      }
      for (const m of all) {
        m.visible = m.count > 0;
        m.instanceMatrix.needsUpdate = m.visible;
        m.boundingSphere = null;
      }
    },
  };
};
