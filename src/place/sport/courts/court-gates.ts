import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Post, Topped } from "../../../base/core/body-collision.ts";
import { me } from "../../../base/core/runtime-globals.ts";
import { type SolidSegment, segmentPost } from "../../../base/core/solid-volume.ts";
import { swing } from "./court-layouts.ts";
import type { Gate } from "./court-meshes.ts";
import { gateLeaf, gatePose } from "./gate-pose.ts";

export const look = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
const ROOM = 24;
const bar = (
  x: number,
  y: number,
  wide: number,
  tall: number,
  thick: number,
  tone: THREE.Color,
): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(wide, tall, thick).translate(x + wide / 2, y + tall / 2, 0);
  g.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(
      Array.from({ length: g.getAttribute("position").count }, () => tone.toArray()).flat(),
      3,
    ),
  );
  return g;
};
export const leaf = (dream: boolean): THREE.BufferGeometry => {
  const { wide: w, tall, thick: t, sill } = gateLeaf(dream),
    tone = new THREE.Color(dream ? 0x8a6540 : 0x39413d),
    many = dream ? 6 : 18,
    thin = dream ? 0.09 : 0.005;
  return mergeGeometries([
    bar(0, sill, t, tall, t, tone),
    bar(w - t, sill, t, tall, t, tone),
    bar(0, sill, w, t, t, tone),
    bar(0, tall, w, t, t, tone),
    bar(0, 1.02, w, t, t, tone),
    bar(w - 0.16, 0.95, 0.11, 0.18, 0.09, tone),
    ...Array.from({ length: many }, (_, k) =>
      bar(
        t + ((w - 2 * t) * (k + 0.5)) / many - thin / 2,
        0.12,
        thin,
        dream ? tall - 0.55 : tall - 0.08,
        thin / (dream ? 3 : 1),
        tone,
      ),
    ),
  ]);
};
export const gates = (scene: THREE.Object3D, dreamt: (x: number, y: number) => boolean) => {
  const both = [false, true].map((dream) => {
      const m = new THREE.InstancedMesh(leaf(dream), look, ROOM);
      Object.assign(m, {
        name: "court gates",
        count: 0,
        visible: false,
        castShadow: true,
        receiveShadow: true,
      });
      scene.add(m);
      return m;
    }),
    opens = new WeakMap<Gate, number>(),
    solids: SolidSegment[] = [];
  const m4 = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    at = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1),
    up = new THREE.Vector3(0, 1, 0);
  const step = (all: Iterable<Gate>, dt: number): void => {
    solids.length = 0;
    for (const m of both) m.count = 0;
    for (const g of all) {
      const far = Math.hypot(g.x - me.x, g.y - me.y);
      if (far > 120) continue;
      const dream = dreamt(g.x, g.y),
        m = both[dream ? 1 : 0],
        open = swing(opens.get(g) ?? 0, me.lift < 3 ? far : 99, dt);
      opens.set(g, open);
      if (m.count >= ROOM) continue;
      const pose = gatePose(g, open, dream);
      m.setMatrixAt(m.count, m4.compose(at.set(pose.x, g.z, -pose.y), turn.setFromAxisAngle(up, pose.turn), one));
      solids.push(pose.solid);
      m.count += 1;
    }
    for (const m of both) {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = m.visible;
      m.boundingSphere = null;
    }
  };
  const posts = (x: number, y: number, reach: number): Topped<Post>[] => {
    const all: Topped<Post>[] = [];
    for (const solid of solids) {
      const post = segmentPost(solid, x, y, reach);
      if (post) all.push(post);
    }
    return all;
  };
  return { step, posts };
};
