import * as THREE from "three";
import { z } from "zod";
import { modern } from "../../../base/city-styles/city.ts";
import { keepOut } from "../../../base/core/nearby-outlines.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { world } from "../../../base/core/world-settings.ts";
import { flagField, flagMaterial, flagRows, setFlagRow } from "../../../base/drawing/shader-nodes/flag.ts";
import { drives, kerbs } from "../../ground/roads/road-network.ts";
import { drawnShape } from "../building-models/instance-shapes.ts";
import data from "./embassies.json" with { type: "json" };
import { catalogue, firstClear, type Ground, guarded, placed } from "./rules.ts";
import guard from "./security.json" with { type: "json" };

const APART = 2.6;
export const flagpoles = (count: number) => {
  const cloth = flagField(count, true, flagRows.embassy),
    poles = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.065, 0.09, 8, 8).translate(0, 4, 0),
      new THREE.MeshStandardMaterial({ color: "#f2f0e8", roughness: 0.8 }),
      count,
    ),
    flags = new THREE.InstancedMesh(cloth, flagMaterial(), count);
  return { cloth, poles, flags };
};
export const embassies = async (
  scene: THREE.Scene,
  land: Ground,
  more: readonly { x: number; y: number; country: string }[] = [],
) => {
  const row = z
    .object({
      country: z.string(),
      source: z.url(),
      start: z.tuple([z.number(), z.number()]),
      stride: z.tuple([z.number(), z.number()]),
      count: z.number().int().max(64),
      setback: z.number().min(3),
    })
    .parse(guard);
  const records = catalogue.parse(data).included,
    { spots, posts } = placed(records, row, kerbs((await drives()).ways)),
    count = records.length + more.length;
  const { cloth, poles, flags } = flagpoles(count);
  scene.add(poles, flags);
  const bollards = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.24, 0.28, 1.05, 12).translate(0, 0.525, 0),
    new THREE.MeshStandardMaterial({ color: "#888780", roughness: 0.85 }),
    64,
  );
  scene.add(bollards);
  const stands = () => modern(world.get().style),
    matrix = new THREE.Matrix4(),
    security: { x: number; y: number; z: number }[] = [],
    made = new Set<number>();
  let last = -Infinity;
  const step = () => {
    const visible = stands();
    poles.visible = flags.visible = visible && poles.count > 0;
    bollards.visible = visible && bollards.count > 0;
    if (!visible || uni.uT.value - last < 0.5) return;
    last = uni.uT.value;
    let n = 0;
    const raised: { x: number; y: number; r: number }[] = [],
      free: Ground = { ...land, posts: (x, y, r) => [...land.posts(x, y, r), ...raised] };
    const raise = (p: { x: number; y: number; z: number; country: string }): void => {
      matrix.makeTranslation(p.x, p.z, -p.y);
      poles.setMatrixAt(n, matrix);
      flags.setMatrixAt(n, matrix);
      raised.push({ x: p.x, y: p.y, r: APART });
      setFlagRow(cloth, n, { ...flagRows.embassy, country: p.country, beat: n * 1.7 });
      n++;
    };
    for (const p of more) {
      const z = Math.hypot(p.x - me.x, p.y - me.y) < 400 ? land.height(p.x, p.y) : null;
      if (z !== null) raise({ ...p, z });
    }
    for (const [k, e] of records.entries()) {
      if (Math.hypot(e.x - me.x, e.y - me.y) > 450) continue;
      const p = firstClear(spots[k], free);
      if (p && Math.hypot(p.x - me.x, p.y - me.y) <= 400) raise({ ...p, country: e.country });
      if (e.country !== row.country) continue;
      for (const p of guarded(posts, land)) {
        if (made.has(p.id)) continue;
        made.add(p.id);
        security.push(p);
        const { x: bx, y: by } = p;
        const post = new THREE.Mesh(bollards.geometry);
        post.position.set(bx, p.z, -by);
        void keepOut(
          [
            [
              [bx - 0.25, by - 0.25],
              [bx + 0.25, by - 0.25],
              [bx + 0.25, by + 0.25],
              [bx - 0.25, by + 0.25],
            ],
          ],
          stands,
        )(drawnShape(post));
      }
    }
    poles.count = flags.count = n;
    poles.visible = flags.visible = n > 0;
    if (n) {
      poles.computeBoundingSphere();
      flags.computeBoundingSphere();
    }
    poles.instanceMatrix.needsUpdate = flags.instanceMatrix.needsUpdate = true;
    cloth.attributes.flag.needsUpdate = true;
    cloth.attributes.dye.needsUpdate = true;
    let b = 0;
    for (const p of security)
      if (Math.hypot(p.x - me.x, p.y - me.y) < 400) {
        matrix.makeTranslation(p.x, p.z, -p.y);
        bollards.setMatrixAt(b++, matrix);
      }
    bollards.count = b;
    bollards.visible = b > 0;
    if (b) bollards.computeBoundingSphere();
    bollards.instanceMatrix.needsUpdate = true;
  };
  poles.count = flags.count = bollards.count = 0;
  poles.visible = flags.visible = bollards.visible = false;
  return { step };
};
