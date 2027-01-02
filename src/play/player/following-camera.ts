import * as THREE from "three";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { wallsNear } from "../../base/core/body-collision.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { see } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { row as blast, quakes } from "../../life/aircraft/crash-explosions.ts";
import { KINDS as JETS } from "../../life/aircraft/helicopter-kinds.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { lidAt } from "../../place/buildings/passages/index.ts";
import { bellyAt } from "../../place/ground/bridges/bridge-decks.ts";
import { roofAt } from "../../place/ground/underground/index.ts";
import { glass } from "../drinking/drink-state.ts";
import { leans } from "../drinking/rules.ts";
import { sky } from "../flying/balloon-controls.ts";
import { dips } from "../flying/landing-stages.ts";
import { flanks } from "./camera-collision.ts";
import type { rig } from "./camera-rig.ts";
import type { Subject } from "./camera-subject.ts";
import { crouch, settles } from "./crouch.ts";
import { taken } from "./current-vehicle.ts";
import { flightRow, flightSeat, flightView } from "./flight-view.ts";
import type { gaze } from "./gaze.ts";
import { eyes, knees } from "./head-bob.ts";
import type { Air } from "./leaps.ts";
import type { Vehicle, Wheels } from "./move.ts";
import type { nearbyScene } from "./nearby.ts";
import type { photography } from "./photo.ts";
import { brow, steady } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";
import type { seating } from "./seating.ts";
import shots from "./shots.json" with { type: "json" };
import { flat } from "./tumble.ts";
import { hides } from "./wall-clearance.ts";

const LEVEL = { up: 0, left: 0 },
  HEADS = {
    nods: 0.8,
    leans: 0.4,
    soon: 9,
  },
  CABIN = 1.5;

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
  const { m, view, camera, sitting, photo, nearby, sight, surface, leaps, bows, own, indoors } = needs;
  const near: number[] = [];
  const springs = knees();
  const heads = { nods: 0, leans: 0 };
  let flightCamera = flightView();
  const eyed = { sat: 0, before: 0, beside: 0, bob: 0, aside: 0, lies: 0 };
  let cab: [number, number, number] | undefined,
    sees: ReturnType<ReturnType<typeof gaze>["step"]>,
    gives: ReturnType<ReturnType<typeof knees>>;
  const turnsHead = ({ dt, inside, home }: Subject): void => {
    const k = 1 - Math.exp(-HEADS.soon * dt),
      much = inside && !steady() ? 1 - home : 0;
    heads.nods += ((inside?.nod ?? 0) * HEADS.nods * much - heads.nods) * k;
    heads.leans += ((inside?.leans ?? 0) * HEADS.leans * much - heads.leans) * k;
  };
  const seatsFlight = ({ dt, up3 }: Subject): number => {
    const inAir = flightRow(world.get().fly, state.blown !== null, state.drop, jet.now?.kind ?? null),
      quick = jet.now && jet.run.craft === "fighter" ? Math.abs(jet.run.v) : Math.hypot(m.vx, m.vy);
    flightCamera = flightSeat(flightCamera, inAir, quick, state.rise, dt);
    sky.other = state.drop !== null || jet.now !== null || state.blown !== null;
    sky.up =
      state.flying ||
      up3 ||
      state.soars ||
      state.stage?.act === "lands" ||
      (state.stage !== null && state.rises !== null);
    return quick;
  };
  const wallsAround = ({ top, shot, fallen, body }: Subject): number[] => {
    const round =
      sitting.now || fallen || body || view.swung() ? [0, 1, 2, 3].map((k) => me.look + (k * Math.PI) / 2) : [me.look];
    return shot === "eyes" || shot === "photo"
      ? near
      : [
          wallsNear(nearby.walls, me.x, me.y, top),
          ...round.map((a) => wallsNear(nearby.walls, me.x - Math.cos(a) * 4, me.y - Math.sin(a) * 4, top)),
        ].flat();
  };
  const findsEyes = ({ dt, ride, shot }: Subject): void => {
    eyed.lies = flat(state.fling);
    cab =
      shot === "eyes" && ride && !jet.now
        ? (shots.cabs as unknown as Partial<Record<string, [number, number, number]>>)[
            (taken.now?.ride === ride ? taken.now.model : own(ride).model) ?? ""
          ]
        : undefined;
    const [fore, high] =
      jet.now && shot === "eyes"
        ? JETS[jet.now.kind].seat
        : cab
          ? [cab[0], cab[1] - own(ride as Vehicle).hover]
          : [0, brow()];
    sees = sight.step(dt, jet.now && shot !== "photo" ? jet.run : null, {
      tilt: me.tilt + heads.nods,
      fore,
      high,
      eyes: shot === "eyes",
      calm: steady(),
    });
    eyed.sat = jet.now ? sees.up - brow() : high - brow();
    eyed.before = jet.now ? sees.ahead : fore;
    eyed.beside = jet.now ? sees.right : 0;
  };
  const feelsLegs = ({ dt, ride, shot, rush }: Subject): void => {
    const { up: bob, left: aside } = shot === "eyes" && !ride && !rush && !sitting.now && !steady() ? eyes.sway : LEVEL;
    eyed.bob = bob;
    eyed.aside = aside;
    gives = springs(
      dt,
      leaps(),
      !photo.left &&
        !ride &&
        !state.trip &&
        !sitting.now &&
        !state.fling &&
        !state.flying &&
        !state.aloft &&
        !state.stage,
    );
    if (dt) settles(state.squat, photo.left ? 0 : Math.hypot(state.vx, state.vy), dt);
  };
  const shakes = (beats: number): number =>
    steady()
      ? 0
      : jet.blasts.reduce(
          (most, b) =>
            Math.max(
              most,
              quakes(
                Math.hypot(b.x - camera.position.x, b.y + camera.position.z, b.z - camera.position.y),
                beats - b.t,
              ),
            ),
          0,
        ) * blast.quake.much;
  const aims = (subject: Subject, quick: number, reaches: number[], far: number): void => {
    const { dt, top, shot, wide, wreckage, fallen, body, inside, home, seen } = subject,
      { sat, before, beside, bob, aside, lies } = eyed;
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
        own: shot === "fly" ? flightCamera.seat : null,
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
    findsEyes(subject);
    feelsLegs(subject);
    aims(subject, quick, reaches, far);
  };
};
