import { named } from "../draw/blocks/named.ts";
import { modern } from "../cities/city";
import * as THREE from "three";
import { z } from "zod";
import { me, uni } from "../core/core";
import { keepOut } from "../core/around";
import { drives, kerbs } from "../road/roads";
import { world } from "../core/world";
import data from "./embassies.json";
import atlas from "./atlas.json";
import guard from "./security.json";
import { catalogue, guarded, frontage, type Ground } from "./rules.ts";

export const flagpoles = (count: number) => {
  const texture = new THREE.TextureLoader().load("/embassy-flags.webp");
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  const cloth = new THREE.PlaneGeometry(2.4, 1.8, 20, 12);
  cloth.translate(1.3, 6.9, 0);
  cloth.setAttribute("flag", new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  named("country flag", material);
  const poles = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.065, 0.09, 8, 8).translate(0, 4, 0),
      new THREE.MeshStandardMaterial({ color: "#f2f0e8", roughness: 0.8 }),
      count,
    ),
    flags = new THREE.InstancedMesh(cloth, material, count);
  return { cloth, poles, flags };
};
export const embassies = async (
  scene: THREE.Scene,
  land: Ground,
  more: readonly { x: number; y: number; country: string }[] = [],
) => {
  const sheet = z
    .object({
      width: z.number().int().max(1024),
      height: z.number().int().max(1024),
      countries: z.array(z.string().regex(/^[a-z]{2}$/)),
    })
    .parse(atlas);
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
    kerb = kerbs((await drives()).ways),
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
    const raise = (p: { x: number; y: number; z: number; country: string }): void => {
      matrix.makeTranslation(p.x, p.z, -p.y);
      poles.setMatrixAt(n, matrix);
      flags.setMatrixAt(n, matrix);
      cloth.attributes.flag.setX(n, sheet.countries.indexOf(p.country));
      n++;
    };
    for (const p of more) {
      const z = Math.hypot(p.x - me.x, p.y - me.y) < 400 ? land.height(p.x, p.y) : null;
      if (z !== null) raise({ ...p, z });
    }
    for (const e of records) {
      if (Math.hypot(e.x - me.x, e.y - me.y) > 450) continue;
      const p = frontage(e, land, kerb);
      if (p && Math.hypot(p.x - me.x, p.y - me.y) <= 400) raise(p);
      if (e.country !== row.country) continue;
      for (const p of guarded(row, land, kerb)) {
        if (made.has(p.id)) continue;
        made.add(p.id);
        security.push(p);
        const { x: bx, y: by } = p;
        keepOut(
          [
            [
              [bx - 0.25, by - 0.25],
              [bx + 0.25, by - 0.25],
              [bx + 0.25, by + 0.25],
              [bx - 0.25, by + 0.25],
            ],
          ],
          stands,
        );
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
