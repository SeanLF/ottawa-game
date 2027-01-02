import * as THREE from "three";
import { pieces, sources } from "../../../base/drawing/shader-nodes/billboard.ts";
import { kindle } from "./fire-light.ts";
import { EMBER, flames, flicker, smoke, TONGUES } from "./flames.ts";
import type { Heat as Any } from "./prop-schema.ts";

type Heat = Exclude<Any, "lamp">;

const LIGHTS = 10,
  MOST: Record<Heat, number> = { fire: 10, steam: 14, smoke: 10 },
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
    lights = Array.from({ length: LIGHTS }, () => new THREE.PointLight(EMBER.colour, 0, 1, 2));
  for (const light of lights) scene.add(light);
  return {
    show: (all: Hearth[], night: number, snow: number, now: number): void => {
      kindle(all, night, now);
      const burns = night > 0.03 ? all.filter((h) => h.heat === "fire" || h.heat === "lamp") : [];
      lights.forEach((light, k) => {
        const h = burns[k];
        light.visible = h !== undefined;
        if (!h) return;
        light.position.set(h.x, h.y + 0.35 * h.size, h.z);
        light.distance = EMBER.reach * Math.max(0.5, h.size);
        light.intensity = EMBER.power * 0.6 * h.size * night * (h.heat === "fire" ? flicker(now, h.x) : 1);
      });
      for (const heat of ["fire", "steam", "smoke"] as const) {
        const list = all.filter((h) => h.heat === heat).slice(0, MOST[heat]),
          { mesh, rows, each } = kinds[heat];
        list.forEach((h, k) => {
          rows[k].set(h.x, h.y, h.z, h.size);
        });
        mesh.geometry.instanceCount = list.length * each;
        mesh.visible = list.length > 0 && (heat !== "steam" || snow > 0.02);
      }
    },
  };
};
