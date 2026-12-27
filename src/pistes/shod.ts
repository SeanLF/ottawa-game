import * as THREE from "three";
import type { Company } from "../people/bodies";
import { patch, uni } from "../core/core";
import { toss } from "../people/clothes";
import table from "../people/riders.json";
import { shellOf, skulls } from "../player/helmet";
import { chosen } from "../traffic/riders";
import { boot, HIGH } from "../rides/boot";
import type { Clip, Spot } from "./goers";

/** Where a foot or the head stands in a frame of a skating act: the sole or the joint, and its turn as x, y, z, w. */
export type Joint = readonly [x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number];
type Rows = Record<string, Record<string, [left: Joint, right: Joint, head: Joint][]>>;
const CAPPED = 0.65;
/** Skating boots for people of the crowd, on blades or on wheels. On wheels most of them wear a helmet. */
export const shod = async (scene: THREE.Scene, folk: Company, paved: boolean, most: number) => {
  const [rows, shell, people] = await Promise.all([
    fetch("/models/folk/shod-2.json").then((r) => {
      if (!r.ok) throw new Error(`shod-2.json ${r.status}`);
      return r.json() as Promise<Rows>;
    }),
    paved ? shellOf("bowl") : null,
    paved ? skulls() : null,
  ]);
  const look = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), "shod", "", "", "", {
    color_fragment: "ploughed = 1.0;",
  });
  const many = (g: THREE.BufferGeometry, name: string, room: number): THREE.InstancedMesh => {
    const m = new THREE.InstancedMesh(g, look, room);
    Object.assign(m, { name, frustumCulled: false, count: 0, visible: false, receiveShadow: true });
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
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
        capped = Boolean(caps && skull) && !table.covered.includes(id) && toss(seed, 30) < CAPPED;
      root.compose(at.set(x, z + HIGH, -y), turn.setFromAxisAngle(up, face + Math.PI / 2), size.setScalar(tall));
      folk.set(kind, x, y, root, act, seed, capped);
      if (boots.count + 2 > most * 2) return;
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
        caps.setColorAt(caps.count, tone.set(chosen(table.shells, toss(seed, 31))));
        caps.count += 1;
        if (caps.instanceColor) caps.instanceColor.needsUpdate = true;
      }
      for (const m of all) {
        m.visible = m.count > 0;
        m.instanceMatrix.needsUpdate = m.visible;
      }
    },
  };
};
