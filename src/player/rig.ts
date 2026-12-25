import * as THREE from "three";
import type { Post } from "../room.ts";
import { reach } from "./reach.ts";
import shots from "./shots.json" with { type: "json" };

export type Shot = "eyes" | "walk" | "bike" | "board" | "fly" | "photo" | "down";
export const lens = shots.lens;
interface Pose { x: number; y: number; z: number; look: number; tilt: number; lean: number; speed: number; shot: Shot; zoom: number | null; wide: number; /** In place of the row of the shot. */ own?: { back: number; up: number; wide: number } | null }
interface Around { walls: readonly number[]; ground: (x: number, y: number) => number; posts: readonly Post[]; lid: (x: number, y: number) => number | null }
const smooth = (t: number): number => t * t * (3 - 2 * t);
export const rig = (camera: THREE.PerspectiveCamera) => {
  const off = new THREE.Vector3(), from = new THREE.Vector3(), goal = new THREE.Vector3(), head = new THREE.Vector3(), way = new THREE.Vector3(), aim = new THREE.Vector3();
  let shot: Shot | null = null, t = 1, wide = shots.eyes.wide, wideFrom = wide, roll = 0, rollFrom = 0, thin = 0, pull = 1, jumped = false;
  const step = (dt: number, p: Pose, { walls, ground, posts, lid }: Around): void => {
    const row = { ...shots[p.shot], ...p.own }, c = Math.cos(p.look), s = Math.sin(p.look), flat = Math.cos(p.tilt), back = row.back + (row.back && !p.own ? p.speed * 0.045 : 0);
    head.set(p.x, p.z, -p.y);
    way.set(c * flat, Math.sin(p.tilt), -s * flat);
    if (shot !== p.shot || jumped) {
      if (shot === null) t = 1; else { t = 0; from.copy(camera.position).sub(head); wideFrom = wide; rollFrom = roll; pull = 1; }
      if (jumped && from.length() > 40) t = 1;
      shot = p.shot;
      jumped = false;
    }
    t = Math.min(1, t + dt / shots.seconds);
    const k = smooth(t);
    goal.copy(way).multiplyScalar(-back);
    goal.x += s * row.side;
    goal.z += c * row.side;
    goal.y += row.up;
    off.copy(from).lerp(goal, k);
    const free = off.lengthSq() > 1e-4 && from.length() * (1 - k) < 8 ? reach(p.x, p.y, p.z, off.x, -off.z, off.y, walls, ground, posts, lid) : 1;
    pull = free < pull ? free : pull + (free - pull) * (1 - Math.exp(-4 * dt));
    camera.position.copy(head).addScaledVector(off, pull);
    camera.lookAt(aim.copy(camera.position).add(way));
    roll = rollFrom + (-p.lean * row.roll - rollFrom) * k;
    if (Math.abs(roll) > 1e-4) camera.rotateZ(roll);
    wide = wideFrom + ((p.zoom ?? row.wide + Math.min(20, p.speed * row.rush)) - wideFrom) * k + Math.max(0, shots.lens.rush - row.wide) * p.wide;
    thin += THREE.MathUtils.clamp((row.back || p.wide ? 1 : 0) - thin, -dt / shots.clear.seconds, dt / shots.clear.seconds);
    if (Math.abs(camera.fov - wide) > 0.02) { camera.fov = wide; camera.updateProjectionMatrix(); }
  };
  return { step, jump: () => { jumped = true; }, away: () => off.length() * pull, still: () => t >= 1, clear: () => smooth(thin) * shots.clear.wide };
};
export type Rig = ReturnType<typeof rig>;
