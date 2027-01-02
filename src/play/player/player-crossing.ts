import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import type { Body } from "../../base/core/body-collision.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { tall } from "../../base/core/solid-registry.ts";
import { world } from "../../base/core/world-settings.ts";
import { hallowed } from "../../life/aircraft/abandoned-aircraft.ts";
import { bursts } from "../../life/aircraft/crash-explosions.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { CRASH, flyers, hurts } from "../flying/flight-physics.ts";
import { articulatedAngle } from "./articulation.ts";
import { atCar } from "./contact.ts";
import { crouch, slid } from "./crouch.ts";
import { rumble } from "./haptics.ts";
import type { playerJetFlight } from "./jet-flight.ts";
import type { Moment } from "./moment.ts";
import type { nearbyScene } from "./nearby.ts";
import type { photography } from "./photo.ts";
import type { playerCollisions } from "./player-collisions.ts";
import { AGAIN, HIGH, HUSH, RECOIL } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";
import { NEAR, SOLE, STEP, steep, treads } from "./treads.ts";

const CLEARS = 9,
  SMALL = { kind: 2, coat: 0.2 };

interface Needs {
  m: Motion;
  ways: Ways;
  photo: ReturnType<typeof photography>;
  nearby: ReturnType<typeof nearbyScene>["current"];
  free: (a: number, b: number, room: Inside | null, climb: number) => boolean;
  rest: () => number;
  frame: () => Body;
  hits: Pick<ReturnType<typeof playerCollisions>, "meets" | "meetsWall" | "struck">;
  blows: ReturnType<typeof playerJetFlight>["blows"];
  pains: (kind: "landing" | "crash", much: number) => void;
  sliding: () => number;
}

export const playerCrossing = (state: PlayerState, needs: Needs) => {
  const { m, ways, photo, nearby, free, rest, frame, hits, blows, pains, sliding } = needs;
  const { solid, roof } = ways.land;
  let crashed = -Infinity;
  const crashes = (lost: number): boolean => {
    const now = performance.now() / 1000;
    if (lost < CRASH || now - crashed < AGAIN) return false;
    crashed = now;
    rumble("wall", 1, 1, 260);
    pains("crash", hurts(lost));
    return true;
  };
  const bends = ({ articulated, from }: Moment): void => {
    if (articulated && from) {
      const angle = articulatedAngle(from, { x: me.x, y: me.y, face: m.face }, articulated.joint ?? 0, {
        walls: nearby.walls,
        boxes: nearby.boxes,
        body: frame(),
        solid,
      });
      if (angle !== null) articulated.joint = angle;
      else {
        const dx = from.x - me.x,
          dy = from.y - me.y;
        me.x = from.x;
        me.y = from.y;
        m.face = from.face;
        hits.meets((at) => atCar(dx, dy, at, "articulated bus"));
        m.vx = m.vy = 0;
      }
    }
  };
  const shifts = (moment: Moment, mx: number, my: number): void => {
    const { dt, room, ride, perch } = moment;
    const climb = state.takes === NEAR ? 0 : state.takes,
      bars = (vx: number, vy: number): boolean => perch && !ride && steep(roof, me.x, me.y, vx, vy, me.lift),
      nose = state.flying ? flyers[world.get().fly].nose / Math.max(1e-6, Math.hypot(mx, my)) : 0;
    if (free(me.x + mx + mx * nose, me.y, room, climb) && !bars(mx, 0)) me.x += mx;
    else {
      hits.meetsWall();
      if (!hits.struck(-Math.sign(mx), 0)) m.vx = 0;
    }
    if (free(me.x, me.y + my + my * nose, room, climb) && !bars(0, my)) me.y += my;
    else {
      hits.meetsWall();
      if (!hits.struck(0, -Math.sign(my))) m.vy = 0;
    }
    bends(moment);
    if (
      state.hop &&
      !ride &&
      !photo.left &&
      (me.lift - rest() > STEP.down || (!room && roof(me.x, me.y) + SOLE > me.lift + state.takes))
    ) {
      me.lift += state.hop;
      state.fall = state.leap;
      state.hop = state.leap = 0;
    }
    if (!room && !ride && !photo.left && !state.aloft && !state.fall) {
      const base = rest();
      if (base > 0) me.lift = treads(me.lift, base, Math.hypot(m.vx, m.vy), dt) ?? me.lift;
    }
  };
  return (moment: Moment): boolean => {
    const { dt, lift0 } = moment;
    if (!state.trip && state.eye !== null && me.lift > lift0)
      me.lift = Math.min(me.lift, tall.under(me.x, me.y, state.eye + lift0) - state.eye);
    const fast: [number, number] = [m.vx, m.vy];
    const mx = m.vx * dt,
      my = m.vy * dt;
    if (!state.trip) shifts(moment, mx, my);
    if (state.flying && flyers[world.get().fly].least && (m.vx !== fast[0] || m.vy !== fast[1]))
      me.lift = Math.min(HIGH, me.lift + CLEARS * dt);
    const lost = Math.hypot(fast[0] - m.vx, fast[1] - m.vy);
    if (state.squat.slide && Math.hypot(m.vx, m.vy) < (sliding() || slid(state.squat.slide)) * crouch.slide.stops)
      state.squat = { ...state.squat, slide: null };
    if (state.flying && world.get().fly === "plane" && bursts(lost, true) && !hallowed(me, HUSH)) {
      [m.vx, m.vy] = fast;
      blows("wall", Math.hypot(...fast), SMALL);
      return true;
    }
    if (state.flying && crashes(lost)) [m.vx, m.vy] = fast.map((v) => -v * RECOIL);
    return false;
  };
};
