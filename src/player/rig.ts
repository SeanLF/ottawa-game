import * as THREE from "three";
import type { Post } from "../core/room.ts";
import { reach, swings } from "./reach.ts";
import shots from "./shots.json" with { type: "json" };

export type Shot =
  | "eyes"
  | "walk"
  | "bike"
  | "board"
  | "boat"
  | "launch"
  | "cutter"
  | "car"
  | "truck"
  | "articulated"
  | "log"
  | "fly"
  | "photo"
  | "down"
  | "thrown";
export const lens = shots.lens;
interface Pose {
  x: number;
  y: number;
  z: number;
  look: number;
  tilt: number;
  lean: number /** The whole picture leans this far, whatever the shot. */;
  rolls?: number /** So much of its top is square to its way and not the sky, for a loop, and rolled by so much. */;
  turns?: { share: number; roll: number } | null;
  speed: number;
  shot: Shot;
  zoom: number | null;
  wide: number /** The camera goes this much further back than the shot asks. */;
  far?: number /** He sits or is held down, so the camera may go round him. */;
  sits?: boolean /** He holds something to aim, so on foot the camera looks past him. */;
  aims?: boolean /** In place of the row of the shot. */;
  own?: { back: number; up: number; wide: number } | null;
}
interface Around {
  walls: readonly number[] /** The sides of what drives around him, see `flanks`. */;
  sides?: readonly number[];
  ground: (x: number, y: number) => number;
  posts: readonly Post[];
  lid: (x: number, y: number) => number | null;
}
/** For so long after he got up the camera may stay beside him, until the wall is no longer right behind him. */
const STAYS = 1.5,
  SWINGS = 7,
  SLIDES = 5,
  ZOOMS = 12,
  STEPS = 7,
  turned = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (t: number): number => t * t * (3 - 2 * t);
export const rig = (camera: THREE.PerspectiveCamera) => {
  const off = new THREE.Vector3(),
    from = new THREE.Vector3(),
    goal = new THREE.Vector3(),
    head = new THREE.Vector3(),
    way = new THREE.Vector3(),
    aim = new THREE.Vector3(),
    tops = new THREE.Vector3(),
    beside = new THREE.Vector3();
  let shot: Shot | null = null,
    t = 1,
    wide = shots.eyes.wide,
    wideFrom = wide,
    roll = 0,
    rollFrom = 0,
    thin = 0,
    pull = 1,
    jumped = false,
    swing = 0,
    goes = 0,
    stays = 0,
    far = 1,
    beyond = 0;
  const step = (dt: number, p: Pose, { walls, sides, ground, posts, lid }: Around): void => {
    far +=
      ((p.shot === "down" || p.shot === "thrown" ? 1 : p.own ? Math.max(1, p.far ?? 1) : (p.far ?? 1)) - far) *
      (1 - Math.exp(-ZOOMS * dt));
    /** With empty hands he stands in the middle. On a narrow screen a step to the side is soon at its edge, so it is smaller there. */
    beyond += ((p.aims ? 1 : 0) - beyond) * (1 - Math.exp(-STEPS * dt));
    const of = { ...shots[p.shot], ...p.own },
      aside = of.side * (p.shot === "walk" ? beyond * Math.min(1, camera.aspect) : 1),
      row = { ...of, side: aside, back: of.back * far, up: of.up * far },
      flat = Math.cos(p.tilt),
      back = row.back + (row.back && !p.own ? p.speed * 0.045 : 0);
    if (p.sits) stays = STAYS;
    else stays -= dt;
    if (!row.back || stays <= 0) goes = 0;
    else if (p.sits || goes)
      goes = swings(p.look, goes, (look) => {
        const x = Math.cos(look),
          y = Math.sin(look),
          ox = -x * flat * back + y * row.side,
          oy = -y * flat * back - x * row.side,
          oz = row.up - Math.sin(p.tilt) * back;
        return reach(p.x, p.y, p.z, ox, oy, oz, walls, ground, posts, lid, sides) * Math.hypot(ox, oy, oz);
      });
    const more = turned(goes - swing),
      quick = Math.max(Math.abs(more) * (1 - Math.exp(-SWINGS * dt)), SLIDES * dt);
    swing =
      Math.abs(more) <= quick || (p.shot === "down" && shot !== "down")
        ? goes
        : turned(swing + Math.sign(more) * quick);
    const c = Math.cos(p.look + swing),
      s = Math.sin(p.look + swing);
    head.set(p.x, p.z, -p.y);
    way.set(c * flat, Math.sin(p.tilt), -s * flat);
    tops.set(0, 1, 0);
    if (p.turns) {
      const { share, roll: by } = p.turns,
        high = aim.set(-c * Math.sin(p.tilt), flat, s * Math.sin(p.tilt));
      beside.crossVectors(way, high);
      tops.lerp(high.multiplyScalar(Math.cos(by)).addScaledVector(beside, Math.sin(by)), share).normalize();
    }
    if (shot !== p.shot || jumped) {
      if (shot === null) t = 1;
      else {
        t = 0;
        from.copy(camera.position).sub(head);
        wideFrom = wide;
        rollFrom = roll;
        pull = 1;
      }
      if ((jumped && from.length() > 40) || p.shot === "down") t = 1; // whoever holds him down is where the camera would pass
      shot = p.shot;
      jumped = false;
    }
    t = Math.min(1, t + dt / shots.seconds);
    const k = smooth(t);
    goal.copy(way).multiplyScalar(-back);
    goal.x += s * row.side;
    goal.z += c * row.side;
    goal.addScaledVector(tops, row.up);
    off.copy(from).lerp(goal, k);
    const free =
      off.lengthSq() > 1e-4 && from.length() * (1 - k) < 8
        ? reach(p.x, p.y, p.z, off.x, -off.z, off.y, walls, ground, posts, lid, sides)
        : 1;
    /** Whatever stands behind a truck, the camera stays behind its load and not in it. */
    const least = ("least" in row ? row.least : 0) / Math.max(off.length(), 0.1),
      /** Whoever was hit has the car right behind him: the view may go through that, but through no wall. */ kept =
        least && p.sits
          ? Math.min(least, reach(p.x, p.y, p.z, off.x, -off.z, off.y, walls, ground, posts, lid, []))
          : least;
    const room = Math.min(1, Math.max(free, kept));
    pull = room < pull ? room : pull + (room - pull) * (1 - Math.exp(-4 * dt));
    camera.position.copy(head).addScaledVector(off, pull);
    camera.up.copy(tops);
    camera.lookAt(aim.copy(camera.position).add(way));
    roll = rollFrom + (-p.lean * row.roll - rollFrom) * k;
    const all = roll + (p.rolls ?? 0);
    if (Math.abs(all) > 1e-4) camera.rotateZ(all);
    wide =
      wideFrom +
      ((p.zoom ?? row.wide + Math.min(20, p.speed * row.rush)) - wideFrom) * k +
      Math.max(0, shots.lens.rush - row.wide) * p.wide;
    thin += THREE.MathUtils.clamp(
      (row.back || p.wide ? 1 : 0) - thin,
      -dt / shots.clear.seconds,
      dt / shots.clear.seconds,
    );
    if (Math.abs(camera.fov - wide) > 0.02) {
      camera.fov = wide;
      camera.updateProjectionMatrix();
    }
  };
  return {
    step,
    jump: () => {
      jumped = true;
    },
    away: () => off.length() * pull,
    swung: () => goes !== 0 || swing !== 0,
    still: () => t >= 1,
    clear: () => smooth(thin) * shots.clear.wide,
  };
};
