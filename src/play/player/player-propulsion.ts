import * as THREE from "three";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { input } from "../../base/core/controls.ts";
import { me, uni, wrap } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { tumbling } from "../../life/physics/city-physics-bridge.ts";
import type { Lying } from "../../life/physics/player-ragdoll.ts";
import { years } from "../character/current-character.ts";
import { windAt } from "../flying/balloon-physics.ts";
import { flown, flyers, paceAt } from "../flying/flight-physics.ts";
import { kneels } from "../flying/landing-stages.ts";
import { trained } from "../skills/index.ts";
import type { rig } from "./camera-rig.ts";
import { crouch, rises as gotUp, slid } from "./crouch.ts";
import { icy, SEATED as SAT_BY, glide as slipped, slips, heads as veers } from "./glide.ts";
import { rumble } from "./haptics.ts";
import type { Moment } from "./moment.ts";
import { rows, type Vehicle, type Wish, walk } from "./move.ts";
import type { photography } from "./photo.ts";
import { HIGH } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";
import { rules as able, powers } from "./powers.ts";
import { swimPace } from "./swim.ts";
import { since as rising, type Tumble, tumbles } from "./tumble.ts";

const GLIDE = { ...rows.walk, gain: 3, ease: 4 },
  AIRS = { ...rows.walk, gain: 1.5, ease: 0.2 },
  LENS = { ...rows.walk, gain: 2.2, ease: 3 },
  COMES = { soon: 3, most: 1.8, after: 0.4 };

interface Needs {
  m: Motion;
  ways: Ways;
  photo: ReturnType<typeof photography>;
  view: ReturnType<typeof rig>;
  wheels: (dt: number, ride: Vehicle, wish: Wish, most: number) => void;
  rest: () => number;
  barred: () => boolean;
  drowned: (x: number, y: number) => boolean;
  surface: (x: number, y: number, z: number) => number;
  balloon: () => boolean;
  headroom: () => number;
}

export const playerPropulsion = (state: PlayerState, needs: Needs) => {
  const { m, ways, photo, view, wheels, rest, barred, drowned, surface, balloon, headroom } = needs;
  const { solid } = ways.land;
  let slipping = 0;
  const getsUp = (f: Tumble, body: Lying, dt: number): void => {
    const age = rising(f);
    if (age === null) return;
    if (!f.up && drowned(body.hips.x, body.hips.y)) {
      f.up = true;
      f.rises = 0;
      return;
    }
    if (!f.up) {
      f.up = true;
      f.rises = tumbling.his.rises({
        ...(years().old ? { manner: "old", rate: 1.25 } : f.hard ? { rate: 1.4 } : { manner: "quick", rate: 1.2 }),
        level: (x, y, z) => {
          const to = surface(x, y, z + 0.6);
          return Math.abs(to - z) < 0.6 ? to : z;
        },
        free: (x, y) => !solid(x, y) && !drowned(x, y),
      });
      m.face = body.face;
    }
    tumbling.his.risen(age);
    if (world.get().camera !== "shoulder") {
      const more = wrap(body.face - me.look),
        most = COMES.most * Math.min(1, age / COMES.after) * dt;
      me.look = wrap(me.look + Math.max(-most, Math.min(most, more * (1 - Math.exp(-COMES.soon * dt)))));
    }
  };
  const sledges = (dt: number, wish: Wish, grounded: boolean): void => {
    const ice = grounded ? icy.at(me.x, me.y) : null,
      was = slipping;
    slipping =
      ice && slips(ice, slipping)
        ? slipped(
            state.squat.slide || !was ? Math.max(was, Math.cos(ice.way) * m.vx + Math.sin(ice.way) * m.vy) : 0,
            ice,
            dt,
          )
        : 0;
    icy.rides = ice && slipping ? veers(ice, wish.side) : null;
    if (ice && icy.rides !== null) {
      if (!was) {
        input.walks();
        rumble("landing", 0.25, 0.35, 400);
      }
      state.squat = {
        ...state.squat,
        down: true,
        flat: false,
        press: null,
        slide: { t: Math.min(SAT_BY, state.squat.slide?.t ?? 0), way: icy.rides, from: slipping },
      };
    } else if (was) state.squat = gotUp({ ...state.squat, slide: null }, { room: headroom() });
  };
  const tumblesAlong = (dt: number): void => {
    if (!state.fling) return;
    const body = state.fling.thrown ? tumbling.his.now() : null;
    if (body) state.hop = state.leap = 0;
    if (!tumbles(state.fling, body ? body.falls : state.hop > 0 || me.lift > rest() + 0.1, dt)) {
      state.fling = null;
      tumbling.his.ends();
    } else if (body && !body.falls) getsUp(state.fling, body, dt);
    m.vx = body && dt ? (body.hips.x - me.x) / dt : (state.fling?.vx ?? 0);
    m.vy = body && dt ? (body.hips.y - me.y) / dt : (state.fling?.vy ?? 0);
  };
  const flies = ({ dt, wish }: Moment): void => {
    const base = rest(),
      f = flyers[world.get().fly],
      { turned, climbed } = flown(
        f,
        m,
        wish,
        {
          lift: me.lift - base,
          tilt: me.tilt,
          pace: paceAt(me.lift, wish.hurry && !f.buoy, state.boost) * trained("flying", "pace"),
          wind: f.buoy && windAt(f.buoy, me.lift, uni.uT.value),
        },
        dt,
      );
    me.look += turned;
    me.lift = THREE.MathUtils.clamp(me.lift + climbed, base, HIGH);
  };
  const walks = ({ dt, wish, room, ride, perch }: Moment): void => {
    const swims =
        ride === null && !room && !state.flying && !state.aloft && barred() && me.lift <= 0 && drowned(me.x, me.y),
      high = !room && !perch && state.aloft && me.lift > 0.5,
      airs = !state.aloft && state.fall !== 0,
      top = airs
        ? Math.max(state.pace, Math.hypot(m.vx, m.vy))
        : high
          ? paceAt(me.lift, wish.hurry, state.boost) * trained("flying", "pace")
          : THREE.MathUtils.lerp(
              THREE.MathUtils.lerp(state.pace, crouch.pace, state.squat.much),
              crouch.flat.pace,
              state.squat.lies,
            );
    sledges(dt, wish, !room && !perch && !high && !airs);
    if (state.squat.slide) {
      const { way } = state.squat.slide,
        v = slipping || slid(state.squat.slide);
      m.vx = Math.cos(way) * v;
      m.vy = Math.sin(way) * v;
      m.face = way;
    } else
      walk(
        high ? GLIDE : airs ? AIRS : rows.walk,
        m,
        kneels(state.stage) ? { ...wish, ahead: 0, side: 0 } : wish,
        swims ? swimPace(wish.hurry) : top * (powers.holds ? able.lifts.pace : 1),
        view.away() > 0.5,
        dt,
      );
  };
  const propels = (moment: Moment): void => {
    const { dt, wish, most, ride, going } = moment;
    if (state.trip) {
      if (!state.trip.rush && !state.trip.firm && (going > 0.2 || (ride && (wish.go > 0.2 || wish.brake > 0.2))))
        state.trip = null;
    } else if (ride) wheels(dt, ride, wish, most);
    else if (state.fling) tumblesAlong(dt);
    else if (photo.left) walk(LENS, m, wish, photo.pace(wish.hurry), false, dt);
    else if (state.drop) state.stage = null;
    else if (state.flying && balloon()) walk(GLIDE, m, wish, able.floats.pace, false, dt);
    else if (state.flying) flies(moment);
    else walks(moment);
  };
  return { propels, sliding: () => slipping };
};
