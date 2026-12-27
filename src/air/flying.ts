import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { canopy } from "../fly/canopy";
import { type Drop, dropped } from "../fly/chute.ts";
import { solid } from "../fly/parts";
import { tinted } from "../rides/parts";
import type { Foe, Missile, Point } from "./fight.ts";

const MOST = 8,
  LIGHTS = 64,
  LONG = 3,
  THICK = 0.11,
  OPENS = 1.3,
  OPENING = 1.1,
  SINKS = 6,
  FALLS = 26,
  PILOTS = 6,
  LIES = 16,
  GREY = 0xdfe2e4,
  SUIT = 0x59614a,
  HELMET = 0xe9e9e6,
  BOOT = 0x26272a;
const missile = (): THREE.BufferGeometry =>
  mergeGeometries([
    tinted(new THREE.CylinderGeometry(THICK, THICK, LONG * 0.82, 10).rotateZ(-Math.PI / 2), GREY),
    tinted(new THREE.ConeGeometry(THICK, LONG * 0.18, 10).rotateZ(-Math.PI / 2).translate(LONG * 0.5, 0, 0), BOOT),
    ...[0, 1].flatMap((k) =>
      [-LONG * 0.36, LONG * 0.12].map((x) =>
        tinted(
          new THREE.BoxGeometry(0.34, 0.02, 0.86).rotateX((k * Math.PI) / 2 + Math.PI / 4).translate(x, 0, 0),
          GREY,
        ),
      ),
    ),
  ]);
/** A pilot who hangs in his straps, small under his parachute: nobody comes nearer than a hundred metres. */
const pilot = (): THREE.BufferGeometry => {
  const limb = (
    r: number,
    l: number,
    at: [number, number, number],
    lean: number,
    colour: number,
  ): THREE.BufferGeometry => tinted(new THREE.CapsuleGeometry(r, l, 3, 8).rotateZ(lean).translate(...at), colour);
  return mergeGeometries([
    limb(0.17, 0.42, [0, 1.12, 0], 0, SUIT),
    tinted(new THREE.SphereGeometry(0.15, 12, 9).translate(0.02, 1.66, 0), HELMET),
    ...[-1, 1].flatMap((s) => [
      limb(0.055, 0.42, [0.04, 1.62, s * 0.24], 0.1, SUIT),
      limb(0.085, 0.34, [0.12, 0.66, s * 0.11], -0.5, SUIT),
      limb(0.07, 0.34, [0.16, 0.26, s * 0.11], 0.15, SUIT),
      tinted(new THREE.BoxGeometry(0.27, 0.1, 0.11).translate(0.2, 0.05, s * 0.11), BOOT),
    ]),
  ]);
};
interface Hangs {
  at: Point & { vx: number; vy: number; vz: number };
  face: number;
  drop: Drop | null;
  age: number;
  landed: number;
  draws: ReturnType<typeof canopy>;
  body: THREE.Group;
  floor: { value: number };
}
export interface Glow extends Point {
  size: number;
  hot: boolean;
}
/** The missiles, the lights of their engines and of the flares, and the pilots who got out. */
export const flying = (scene: THREE.Scene, ground: (x: number, y: number) => number) => {
  const bodies = new THREE.InstancedMesh(
      missile(),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
      MOST,
    ),
    lights = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 10, 8),
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      LIGHTS,
    ),
    place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    way = new THREE.Vector3(),
    size = new THREE.Vector3(1, 1, 1),
    spin = new THREE.Quaternion(),
    ahead = new THREE.Vector3(1, 0, 0),
    hot = new THREE.Color(0xffb45c),
    white = new THREE.Color(0xfff3d8);
  Object.assign(bodies, { frustumCulled: false, count: 0, name: "missiles" });
  Object.assign(lights, { frustumCulled: false, count: 0, renderOrder: 13, name: "flares" });
  for (let k = 0; k < LIGHTS; k += 1) lights.setColorAt(k, white);
  scene.add(bodies, lights);
  const pilots: Hangs[] = [];
  let person: THREE.BufferGeometry | null = null;
  return {
    things: [bodies, lights],
    /** `eye`: from where they are seen, so that a light far away is still a dot. */
    draws: (missiles: readonly Missile[], glows: readonly Glow[], eye: THREE.Vector3): void => {
      bodies.count = Math.min(MOST, missiles.length);
      for (let k = 0; k < bodies.count; k += 1) {
        const m = missiles[k];
        bodies.setMatrixAt(
          k,
          place.compose(
            at.set(m.x, m.z, -m.y),
            spin.setFromUnitVectors(ahead, way.set(m.vx, m.vz, -m.vy).normalize()),
            size.setScalar(1),
          ),
        );
      }
      lights.count = Math.min(LIGHTS, glows.length);
      for (let k = 0; k < lights.count; k += 1) {
        const g = glows[k];
        at.set(g.x, g.z, -g.y);
        lights.setMatrixAt(
          k,
          place.compose(at, spin.identity(), size.setScalar(Math.max(g.size, at.distanceTo(eye) * 0.0019))),
        );
        lights.setColorAt(k, g.hot ? hot : white);
      }
      bodies.instanceMatrix.needsUpdate = lights.instanceMatrix.needsUpdate = true;
      if (lights.instanceColor) lights.instanceColor.needsUpdate = true;
      bodies.visible = bodies.count > 0;
      lights.visible = lights.count > 0;
    },
    leaves: (f: Foe): void => {
      const off = (p: Hangs): number => Math.hypot(p.at.x - f.x, p.at.y - f.y),
        free =
          pilots.find((p) => !p.drop && p.landed > LIES) ??
          (pilots.length >= PILOTS ? pilots.reduce((a, b) => (off(a) > off(b) ? a : b)) : null),
        c = Math.cos(f.face),
        s = Math.sin(f.face),
        start = {
          at: { x: f.x, y: f.y, z: f.z + 4, vx: c * f.v * 0.6, vy: s * f.v * 0.6, vz: 14 },
          face: f.face,
          drop: dropped(c * f.v, s * f.v, 0, f.face),
          age: 0,
          landed: 0,
        };
      if (free) {
        Object.assign(free, start);
        free.body.visible = true;
        return;
      }
      const floor = { value: 0 },
        body = solid((person ??= pilot()), floor);
      body.name = "pilot";
      scene.add(body);
      pilots.push({ ...start, draws: canopy(scene), body, floor });
    },
    step: (dt: number): void => {
      for (const p of pilots) {
        const { at: a } = p;
        if (!p.drop && p.landed > LIES) {
          p.body.visible = false;
          continue;
        }
        if (p.drop) {
          p.age += dt;
          const opened = p.age > OPENS,
            slow = Math.exp(-(opened ? 1.6 : 0.5) * dt),
            low = ground(a.x, a.y);
          a.vx *= slow;
          a.vy *= slow;
          a.vz += ((opened ? -SINKS : -FALLS) - a.vz) * (1 - Math.exp(-(opened ? 2.2 : 0.7) * dt));
          a.x += (a.vx + (opened ? 1.4 : 0)) * dt;
          a.y += a.vy * dt;
          a.z = Math.max(low, a.z + a.vz * dt);
          p.floor.value = low;
          p.drop = {
            ...p.drop,
            act: !opened ? "falls" : p.age < OPENS + OPENING ? "opens" : "glides",
            t: Math.max(0, p.age - OPENS),
          };
          p.body.position.set(a.x, a.z, -a.y);
          p.body.rotation.set(0, p.face, opened ? Math.sin(p.age * 1.3) * 0.08 : p.age * 2.4);
          if (a.z <= low) {
            p.drop = null;
            p.body.rotation.z = 0;
          }
        } else p.landed += dt;
        p.draws(dt, { x: a.x, y: a.y, z: a.z, face: p.face, lean: 0, drop: p.drop, under: ground });
      }
    },
    /** For whoever checks it. */
    pilots: (): readonly Point[] => pilots.filter((p) => p.drop).map((p) => p.at),
  };
};
