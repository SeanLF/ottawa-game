import * as THREE from "three";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { see } from "../../base/core/ui-store.ts";
import { row as blast } from "../../life/aircraft/crash-explosions.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { lidAt } from "../../place/buildings/passages/index.ts";
import { bellyAt } from "../../place/ground/bridges/bridge-decks.ts";
import { roofAt } from "../../place/ground/underground/index.ts";
import { glass } from "../drinking/drink-state.ts";
import { leans } from "../drinking/rules.ts";
import { dips } from "../flying/landing-stages.ts";
import { flanks } from "./camera-collision.ts";
import { cameraEyes } from "./camera-eyes.ts";
import type { rig } from "./camera-rig.ts";
import type { Subject } from "./camera-subject.ts";
import { cameraSurroundings } from "./camera-surroundings.ts";
import { crouch } from "./crouch.ts";
import type { gaze } from "./gaze.ts";
import type { Air } from "./leaps.ts";
import type { Vehicle, Wheels } from "./move.ts";
import type { nearbyScene } from "./nearby.ts";
import type { photography } from "./photo.ts";
import { steady } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";
import type { seating } from "./seating.ts";
import { hides } from "./wall-clearance.ts";

const CABIN = 1.5;

interface Needs {
  m: Motion;
  view: ReturnType<typeof rig>;
  camera: Ways["camera"];
  sitting: ReturnType<typeof seating>;
  photo: ReturnType<typeof photography>;
  nearby: ReturnType<typeof nearbyScene>["current"];
  sight: ReturnType<typeof gaze>;
  surface: (x: number, y: number, z: number) => number;
  leaps: () => Air | null;
  bows: () => number;
  own: (ride: Vehicle) => Wheels;
  indoors: () => Inside | null;
}

export const followingCamera = (state: PlayerState, needs: Needs) => {
  const { m, view, camera, sitting, photo, nearby, surface, bows, indoors } = needs;
  const { turnsHead, looks, eyed, heads, cabin, seen: lately, sprung } = cameraEyes(state, needs);
  const { seatsFlight, wallsAround, shakes, seat } = cameraSurroundings(state, needs);
  const aims = (subject: Subject, quick: number, reaches: number[], far: number): void => {
    const { dt, top, shot, wide, wreckage, fallen, body, inside, home, seen } = subject,
      { sat, before, beside, bob, aside, lies } = eyed,
      cab = cabin(),
      sees = lately(),
      gives = sprung();
    const beats = uni.uT.value,
      shock = shakes(beats),
      sways = (n: number): number => shock * Math.sin(beats * n + n);
    const covered = bellyAt(me.x, me.y, top) !== null;
    view.step(
      dt,
      {
        x:
          (wreckage?.x ?? (inside ? THREE.MathUtils.lerp(inside.x, me.x, home ** 4) : me.x)) +
          Math.cos(m.face) * before -
          Math.sin(m.face) * (aside - beside + (cab?.[2] ?? 0)) +
          sways(47),
        y:
          (wreckage?.y ?? (inside ? THREE.MathUtils.lerp(inside.y, me.y, home ** 4) : me.y)) +
          Math.sin(m.face) * before +
          Math.cos(m.face) * (aside - beside + (cab?.[2] ?? 0)) +
          sways(53),
        z:
          (wreckage?.z ?? seen ?? top) +
          sways(61) +
          sat +
          bob +
          (steady() ? 0 : shot === "eyes" ? gives.eyes : gives.behind) -
          (wreckage || seen !== null ? 0 : lies) * (shot === "eyes" ? 1.35 : fallen ? 1.1 : 0.5) -
          dips(state.stage) * (shot === "eyes" ? 1 : 0.3) -
          bows() * (shot === "eyes" ? 1 : crouch.behind),
        look: me.look + (fallen && state.fling ? state.fling.t * 0.12 : 0),
        tilt: (fallen ? -0.95 : (wreckage?.tilt ?? sees.tilt)) + sways(39) * blast.quake.tilts,
        lean: shot === "eyes" ? m.lean + (body ? 0 : lies * 0.9) : m.lean,
        speed: quick,
        shot,
        turns: sees.turns,
        zoom: photo.left ? photo.zoom : null,
        wide,
        rolls: (steady() || photo.left ? 0 : leans(glass.had(), uni.uT.value)) + heads.leans + sees.rolls,
        sits: (sitting.now !== null && !sitting.now.up) || fallen || body !== null,
        aims: see("hand") !== "empty",
        own: shot === "fly" ? seat() : null,
        far,
      },
      {
        walls: reaches,
        sides: shot === "eyes" || shot === "photo" ? [] : flanks(nearby.boxes, me.x, me.y, state.eye ?? 0),
        ground: (x, y) => surface(x, y, top),
        posts: hides(indoors(), nearby.posts, me, state.eye ?? 0),
        lid: (x, y, z) => lidAt(x, y, top) ?? roofAt(x, y, top) ?? bellyAt(x, y, top, covered ? undefined : z),
      },
    );
    jet.inside = shot === "eyes" && view.away() < CABIN;
    uni.uClear.value.set(me.x, top, -me.y, view.clear());
    uni.uMe.value.set(me.x, me.y, top);
    camera.updateMatrixWorld();
  };
  return (subject: Subject, far: number): void => {
    turnsHead(subject);
    const quick = seatsFlight(subject),
      reaches = wallsAround(subject);
    looks(subject);
    aims(subject, quick, reaches, far);
  };
};
