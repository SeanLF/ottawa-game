import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { me, patch, uni } from "../../core/core";
import { toned } from "../../melee/shapes.ts";
import type { View } from "..";
import { glare } from "./glare.ts";
import { type Flight, flown, grenades, thrown } from "./grenades.ts";
import type { noise } from "./noise.ts";
import { sparks } from "./sparks.ts";

const MOST = 4,
  OLIVE = 0x4d5236,
  STEEL = 0x8b8f8c;
const shape = (): THREE.BufferGeometry =>
  mergeGeometries([
    toned(new THREE.SphereGeometry(0.045, 12, 9).scale(1, 1.2, 1).toNonIndexed(), OLIVE),
    toned(new THREE.CylinderGeometry(0.017, 0.02, 0.03, 8).translate(0, 0.062, 0).toNonIndexed(), STEEL),
    toned(new THREE.BoxGeometry(0.012, 0.075, 0.018).rotateZ(0.35).translate(0.036, 0.045, 0).toNonIndexed(), STEEL),
  ]);
/** The grenades in the air and on the ground, and how they go off. Whom that hurts is for the game to say. */
export const bombs = (
  view: View,
  ground: (x: number, y: number) => number,
  sounds: Pick<ReturnType<typeof noise>, "blast" | "lands">,
  bursts: (at: Flight) => void,
) => {
  const paint = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), "grenade", "", "", "", {
      color_fragment: "ploughed = 1.0;",
    }),
    mesh = new THREE.InstancedMesh(shape(), paint, MOST),
    fly = sparks(view.scene, ground, true),
    light = glare(view.scene),
    way = new THREE.Vector3(),
    m = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    at = new THREE.Vector3(),
    axis = new THREE.Vector3(1, 0, 0.4).normalize(),
    one = new THREE.Vector3(1, 1, 1);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  Object.assign(mesh, { name: "grenades", frustumCulled: false, count: 0, visible: false });
  view.scene.add(mesh);
  let all: Flight[] = [],
    last = -9;
  view.warm([mesh, fly.all, light.all]).catch((e: unknown) => {
    console.warn("grenades not warm", String(e));
  });
  const from = (x: number, y: number) => ({
    left: Math.sin(Math.atan2(y - me.y, x - me.x) - me.look),
    far: Math.hypot(x - me.x, y - me.y),
  });
  return {
    /** Lets one go along his look; false while his hand is still coming back. */
    throws: (): boolean => {
      const t = uni.uT.value,
        { position: p } = view.camera;
      if (t - last < grenades.every || all.length === MOST) return false;
      last = t;
      view.camera.getWorldDirection(way);
      const side = [-Math.cos(me.look + Math.PI / 2), -Math.sin(me.look + Math.PI / 2)];
      all = [...all, thrown(p.x - side[0] * 0.25, -p.z - side[1] * 0.25, p.y - 0.15, [way.x, -way.z, way.y])];
      return true;
    },
    step: (dt: number): void => {
      all = all.map((f) => {
        const next = flown(f, dt, ground, view.wall);
        if (next.vz > 0 && f.vz < -2) sounds.lands("road", from(next.x, next.y));
        return next;
      });
      for (const f of all)
        if (f.age >= grenades.fuse) {
          fly.over(f.x, f.y);
          fly.blast([f.x, f.y, f.z + 0.3]);
          light.at(at.set(f.x, f.z + 0.5, -f.y), 2);
          sounds.blast(from(f.x, f.y));
          bursts(f);
        }
      all = all.filter((f) => f.age < grenades.fuse);
      mesh.count = all.length;
      mesh.visible = all.length > 0;
      all.forEach((f, k) => {
        mesh.setMatrixAt(
          k,
          m.compose(
            at.set(f.x, f.z, -f.y),
            turn.setFromAxisAngle(axis, Math.hypot(f.vx, f.vy) > 0.3 ? f.age * 11 : 1.4),
            one,
          ),
        );
      });
      mesh.instanceMatrix.needsUpdate = true;
      fly.step(dt);
      light.step(dt, uni.uNight.value);
    },
    stow: (): void => {
      view.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
      paint.dispose();
      fly.stow();
      light.stow();
    },
  };
};
