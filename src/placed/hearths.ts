import * as THREE from "three";
import { flames, pool, quads, steam } from "./fire";
import { kindle } from "./lamps";
import type { Heat as Any } from "./rows";

/** Everything but a lamp has a picture of its own here; a lamp only lights what stands around it. */
type Heat = Exclude<Any, "lamp">;

const MOST: Record<Heat, number> = { fire: 10, steam: 14, smoke: 10 },
  EACH: Record<Heat, number> = { fire: 8, steam: 5, smoke: 7 };
export interface Hearth {
  heat: Any;
  x: number;
  y: number;
  z: number;
  size: number;
}
/** Small fires and steaming pots: one draw call for all flames, one for all steam, one for the light on the ground at night. The nearest ones win. */
export const hearths = (scene: THREE.Scene) => {
  const make = (
    heat: Heat | "light",
    most: number,
    each: number,
    material: THREE.Material,
    shape: THREE.InstancedBufferGeometry,
    order: number,
  ) => {
    const spot = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4, false, each).setUsage(
        THREE.DynamicDrawUsage,
      ),
      mesh = new THREE.Mesh(shape.setAttribute("spot", spot), material);
    Object.assign(mesh, { frustumCulled: false, visible: false, renderOrder: order, name: `hearth ${heat}` });
    scene.add(mesh);
    return { mesh, spot, shape, most, each };
  };
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    disc = new THREE.InstancedBufferGeometry();
  disc.index = flat.index;
  disc.setAttribute("position", flat.attributes.position).setAttribute("uv", flat.attributes.uv);
  const kinds = {
      fire: make("fire", MOST.fire, EACH.fire, flames(1, 0, true), quads(EACH.fire, MOST.fire), 14),
      steam: make("steam", MOST.steam, EACH.steam, steam(true), quads(EACH.steam, MOST.steam), 15),
      smoke: make("smoke", MOST.smoke, EACH.smoke, steam(true, true), quads(EACH.smoke, MOST.smoke), 15),
    },
    light = make("light", MOST.fire, 1, pool(true), disc, 13);
  return {
    show: (all: Hearth[], night: number, snow: number, now: number): void => {
      kindle(all, night, now);
      for (const heat of ["fire", "steam", "smoke"] as const) {
        const list = all.filter((h) => h.heat === heat).slice(0, MOST[heat]);
        for (const { mesh, spot, shape, each } of heat === "fire" ? [kinds.fire, light] : [kinds[heat]]) {
          list.forEach((h, k) => {
            spot.setXYZW(k, h.x, h.y, h.z, h.size);
          });
          spot.needsUpdate = true;
          shape.instanceCount = list.length * each;
          mesh.visible = list.length > 0 && (mesh !== light.mesh || night > 0.03) && (heat !== "steam" || snow > 0.02);
        }
      }
    },
  };
};
