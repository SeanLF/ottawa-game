import * as THREE from "three";
import { topOf } from "../../base/drawing/geometry-height.ts";
import type { Item } from "./apron-layout.ts";
import rules from "./baggage-cart-model.json" with { type: "json" };
import { cart, type Load } from "./baggage-cart-model.ts";
import { coupled, type Pose, towed } from "./tow-chain.ts";

export const carts = (
  scene: THREE.Scene,
  skin: THREE.Material,
  trains: readonly Item[],
  ground: (x: number, y: number) => number | null,
) => {
  const places = rules.places as [number, Load][],
    poses: Pose[][] = trains.map(({ x, y, turn }) =>
      places.map(([ahead]) => ({ x: x + Math.cos(turn) * ahead, y: y + Math.sin(turn) * ahead, face: turn })),
    ),
    group = Object.assign(new THREE.Group(), { name: "apron carts" }),
    place = new THREE.Matrix4(),
    spin = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    at = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1);
  const meshes = (["open", "curtain"] as const).map((load) => {
    const own = trains.flatMap((_, train) => places.flatMap(([, is], k) => (is === load ? [{ train, k }] : []))),
      mesh = new THREE.InstancedMesh(cart(load), skin, own.length);
    Object.assign(mesh, { name: `apron ${load} cart`, castShadow: true, receiveShadow: true });
    group.add(mesh);
    return { mesh, own };
  });
  const lay = (only = -1): void => {
    for (const { mesh, own } of meshes) {
      own.forEach(({ train, k }, n) => {
        if (only >= 0 && train !== only) return;
        const { x, y, face } = poses[train][k];
        mesh.setMatrixAt(n, place.compose(at.set(x, ground(x, y) ?? 0, -y), spin.setFromAxisAngle(up, face), one));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  };
  lay();
  scene.add(group);
  let pulled = false;
  return {
    top: Math.max(...meshes.map(({ mesh }) => topOf(mesh.geometry))),
    show: (near: boolean, tug: Pose | null): Item | null => {
      const train = tug ? coupled(tug, poses) : -1;
      group.visible = near || pulled;
      if (!tug || train < 0) return null;
      const next = towed(tug, poses[train]);
      if (next.every((p, k) => Math.hypot(p.x - poses[train][k].x, p.y - poses[train][k].y) < 1e-3)) return null;
      poses[train] = next;
      pulled = true;
      lay(train);
      return trains[train];
    },
  };
};
