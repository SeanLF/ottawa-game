import * as THREE from "three";
import { banks, type Seat } from "../seats/places.ts";
import type { Group } from "./stage";

type Spots = Record<string, [x: number, y: number, z: number, face: number][]>;
const LIST = "/models/kit/seats-3.json",
  NEAR = 4;
/** The seats of everything that stands in the streets, as `src/seats/bake.mjs` read them from the shapes. */
export const benched = (
  groups: (x: number, y: number) => readonly Group[],
  there: (g: Pick<Group, "city" | "months">, x: number, y: number) => boolean,
): void => {
  let spots: Spots = {};
  fetch(LIST)
    .then((r) => {
      if (!r.ok) throw new Error(`${LIST} ${r.status}`);
      return r.json();
    })
    .then((all: Spots) => {
      spots = all;
    })
    .catch((e) => {
      console.warn("no seats", String(e));
    });
  const m = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    way = new THREE.Vector3();
  banks.set("kit", {
    near: function* (x, y, far = NEAR): Generator<Seat> {
      for (const g of groups(x, y)) {
        const own = spots[g.shape];
        if (own)
          for (let k = 0; k < g.count; k += 1) {
            const px = g.places[k * 16 + 12],
              py = -g.places[k * 16 + 14];
            if (Math.abs(px - x) > far || Math.abs(py - y) > far || !there(g, px, py)) continue;
            m.fromArray(g.places, k * 16);
            for (const [sx, sy, sz, face] of own) {
              at.set(sx, sy, sz).applyMatrix4(m);
              way.set(Math.cos(face), 0, -Math.sin(face)).transformDirection(m);
              yield { x: at.x, y: -at.z, z: at.y, face: Math.atan2(-way.z, way.x) };
            }
          }
      }
    },
  });
};
