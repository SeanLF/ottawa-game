import * as THREE from "three";
import { pieces, sources } from "../draw/blocks/billboard.ts";
import { flames, pool, smoke, TONGUES } from "./fire";
import { kindle } from "./lamps";
import type { Heat as Any } from "./rows";

type Heat = Exclude<Any, "lamp">;

const MOST: Record<Heat, number> = { fire: 10, steam: 14, smoke: 10 },
  EACH: Record<Heat, number> = { fire: TONGUES, steam: 5, smoke: 7 };
export interface Hearth {
  heat: Any;
  x: number;
  y: number;
  z: number;
  size: number;
}
export const hearths = (scene: THREE.Scene) => {
  const rising = (heat: Heat) => {
    const each = EACH[heat],
      held = sources(MOST[heat], each),
      root = held.at.xyz,
      size = held.at.w,
      mesh = new THREE.Mesh(pieces(0));
    Object.assign(mesh, heat === "fire" ? flames(root, size) : smoke(`hearth-${heat}`, root, size, true), {
      visible: false,
      name: `hearth ${heat}`,
    });
    scene.add(mesh);
    return { mesh, rows: held.rows, each };
  };
  const kinds = { fire: rising("fire"), steam: rising("steam"), smoke: rising("smoke") },
    flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    disc = new THREE.InstancedBufferGeometry(),
    spot = new THREE.InstancedBufferAttribute(new Float32Array(MOST.fire * 4), 4).setUsage(THREE.DynamicDrawUsage);
  disc.index = flat.index;
  disc.setAttribute("position", flat.attributes.position).setAttribute("uv", flat.attributes.uv);
  const light = new THREE.Mesh(disc.setAttribute("spot", spot), pool(true));
  Object.assign(light, { frustumCulled: false, visible: false, renderOrder: 13, name: "hearth light" });
  scene.add(light);
  return {
    show: (all: Hearth[], night: number, snow: number, now: number): void => {
      kindle(all, night, now);
      for (const heat of ["fire", "steam", "smoke"] as const) {
        const list = all.filter((h) => h.heat === heat).slice(0, MOST[heat]),
          { mesh, rows, each } = kinds[heat];
        list.forEach((h, k) => {
          rows[k].set(h.x, h.y, h.z, h.size);
          if (heat === "fire") spot.setXYZW(k, h.x, h.y, h.z, h.size);
        });
        mesh.geometry.instanceCount = list.length * each;
        mesh.visible = list.length > 0 && (heat !== "steam" || snow > 0.02);
        if (heat !== "fire") continue;
        spot.needsUpdate = true;
        disc.instanceCount = list.length;
        light.visible = list.length > 0 && night > 0.03;
      }
    },
  };
};
