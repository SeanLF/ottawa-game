import * as THREE from "three";
import { patch } from "../../core/core";
import { flies, type Shot, type Team, thrown } from "./flight.ts";
import type { Triple } from "../zombies/gun.ts";
import { pellet } from "./kit";

const ROOM = 64,
  LASTS = 3;
/** The balls in the air. Each flies a piece per frame, and `meets` says whether it hit something on that piece. */
export const balls = (scene: THREE.Scene, tones: readonly number[], speed: number) => {
  const mesh = new THREE.InstancedMesh(
      pellet(),
      patch(new THREE.MeshStandardMaterial({ roughness: 0.3 }), "paint-ball", "", "", "", {
        color_fragment: "ploughed = 1.0;",
        emissivemap_fragment: "totalEmissiveRadiance += diffuseColor.rgb * 0.35;",
      }),
      ROOM,
    ),
    at = new THREE.Vector3(),
    way = new THREE.Vector3(),
    ahead = new THREE.Vector3(0, 0, 1),
    turn = new THREE.Quaternion(),
    size = new THREE.Vector3(0.035, 0.035, 0.19),
    m = new THREE.Matrix4(),
    tint = new THREE.Color();
  let air: Shot[] = [];
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, tint.set(0xffffff));
  Object.assign(mesh, { name: "paint-balls", frustumCulled: false, count: 0, visible: false });
  scene.add(mesh);
  return {
    all: [mesh],
    count: (): number => air.length,
    send: (from: Triple, to: Triple, team: Team, who: number): void => {
      if (air.length < ROOM) air.push(thrown(from, to, speed, team, who));
    },
    step: (dt: number, meets: (from: Triple, way: Triple, far: number, shot: Shot) => boolean): void => {
      air = air.flatMap((s) => {
        const n = flies(s, dt),
          d: Triple = [n.at[0] - s.at[0], n.at[1] - s.at[1], n.at[2] - s.at[2]],
          far = Math.hypot(...d);
        return n.age > LASTS || (far > 0 && meets(s.at, [d[0] / far, d[1] / far, d[2] / far], far, s)) ? [] : [n];
      });
      air.forEach((s, k) => {
        mesh.setMatrixAt(
          k,
          m.compose(
            at.set(s.at[0], s.at[2], -s.at[1]),
            turn.setFromUnitVectors(ahead, way.set(s.go[0], s.go[2], -s.go[1]).normalize()),
            size,
          ),
        );
        mesh.setColorAt(k, tint.set(tones[s.team]));
      });
      mesh.count = air.length;
      mesh.visible = air.length > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    clear: (): void => {
      air = [];
    },
    stow: (): void => {
      scene.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    },
  };
};
