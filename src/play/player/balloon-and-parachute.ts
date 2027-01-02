import * as THREE from "three";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { wrap } from "../../base/core/angle-wrap.ts";
import { input } from "../../base/core/controls.ts";
import { happen, WHAT } from "../../base/core/game-events.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { tiny, years } from "../character/current-character.ts";
import { onHill } from "../emotes/index.ts";
import { sky } from "../flying/balloon-controls.ts";
import { type Buoy, warmed } from "../flying/balloon-physics.ts";
import { flyers, glides } from "../flying/flight-physics.ts";
import { CROUCH, FADES, PUSH, TAPS } from "../flying/landing-stages.ts";
import type { Drop } from "../flying/parachute-rules.ts";
import { dropped, next as fallen, opens, packed, softly, spot, warns } from "../flying/parachute-rules.ts";
import { rumble } from "./haptics.ts";
import type { Vehicle, Wish } from "./move.ts";
import type { photography } from "./photo.ts";
import { ABOVE, AGAIN, HARSH, HIGH, SAYS } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";
import { floated, powers } from "./powers.ts";
import { settling, sinks } from "./shore.ts";
import { depthOf, sinkRate } from "./swim.ts";
import { STEP } from "./treads.ts";

const HOVERS = 4.2,
  LIFTS = 1.8;

interface Needs {
  m: Motion;
  ways: Ways;
  rest: () => number;
  barred: () => boolean;
  drowned: (x: number, y: number) => boolean;
  pains: (kind: "landing" | "crash", much: number) => void;
  hops: () => void;
  photo: ReturnType<typeof photography>;
  indoors: () => Inside | null;
  riding: () => Vehicle | null;
  falls: (dt: number, base: number) => void;
  comesDown: (speed: number) => void;
}

export const playerBalloonAndParachute = (state: PlayerState, needs: Needs) => {
  const { m, ways, rest, barred, drowned, pains, hops, photo, indoors, riding, falls, comesDown } = needs;
  const { ice, paved } = ways;
  let fell = 0;
  const plunges = (): void => {
    state.drop = dropped(m.vx, m.vy, state.fall, m.face);
    fell = me.lift;
    state.told = -Infinity;
    state.aloft = state.flying = state.flew = false;
    state.rises = null;
    state.stage = null;
    state.hop = state.shoots = state.heat = 0;
  };
  const hangs = (b: Buoy, dt: number, up: number, base: number): void => {
    const over = barred() && drowned(me.x, me.y),
      low = over ? Math.max(base, ABOVE) : base;
    if (!state.aloft) {
      state.rises = base + HOVERS;
      state.heat = 0;
    }
    if (state.rises !== null && (up < -0.1 || me.lift >= state.rises)) state.rises = null;
    const asks = state.rises === null ? up : 1;
    state.aloft = true;
    state.fall = 0;
    sky.burns = asks > 0.1;
    state.heat = warmed(b, state.heat, asks, me.lift - low, dt);
    me.lift = Math.min(HIGH, Math.max(low, me.lift + state.heat * dt));
    if (me.lift >= HIGH) state.heat = Math.min(0, state.heat);
    if (me.lift <= low + 0.02) {
      state.heat = Math.max(0, state.heat);
      if (asks <= 0 && !over) state.aloft = false;
    }
  };
  const climbs = (dt: number, up: number): void => {
    sky.burns = false;
    if (photo.left) {
      photo.rise(dt, up, HIGH);
      return;
    }
    const base = rest();
    if (state.stage?.act === "crouch") {
      if (up < 0.1 && state.rises === null) {
        if (state.stage.t >= TAPS) {
          state.stage = null;
          hops();
        }
        return;
      }
      if (state.stage.t < CROUCH) return;
      off();
    } else if (
      up > 0.1 &&
      !state.aloft &&
      !state.trip &&
      !indoors() &&
      world.get().fly === "arms" &&
      me.lift - base < 2
    ) {
      if (me.lift <= base + 0.02) {
        state.stage = { act: "crouch", t: 0, hard: 1 };
        return;
      }
      off();
    }
    if (state.aloft && !state.trip && balloon()) {
      giggles(dt, up, base);
      return;
    }
    const { buoy } = flyers[world.get().fly];
    if (buoy && !state.trip && !indoors() && (state.aloft || up > 0.1)) {
      hangs(buoy, dt, up, base);
      return;
    }
    state.heat = 0;
    const to = me.lift + (up * (10 + me.lift * 0.5) + state.shoots) * dt,
      pushed = state.shoots * dt;
    state.shoots = state.shoots < 0.5 ? 0 : state.shoots * Math.exp(-FADES * dt);
    if (state.rises !== null && Math.abs(up) < 0.1 && me.lift < state.rises - 0.15) {
      me.lift = Math.min(state.rises, me.lift + pushed + (state.rises - me.lift) * (1 - Math.exp(-LIFTS * dt)));
      return;
    }
    state.rises = null;
    const on = state.flying && glides(flyers[world.get().fly], Math.hypot(m.vx, m.vy), up);
    if (on) me.lift = Math.max(me.lift, base);
    if (up > 0.1) {
      state.aloft = true;
      state.fall = 0;
    } else if (me.lift <= base + 0.02 && !on) {
      state.aloft = false;
      if (state.fall < 0) comesDown(-state.fall);
      state.fall = 0;
    }
    if (!state.aloft && !state.trip && base > 0 && !state.fall && me.lift - base <= STEP.down) return;
    if (!state.aloft && !state.trip && me.lift > base + 0.02) {
      if (me.lift - base > opens.high && !indoors() && packed(world.get().fly, past())) plunges();
      else falls(dt, base);
      return;
    }
    if (
      !state.trip &&
      !indoors() &&
      barred() &&
      me.lift < 12 &&
      drowned(me.x, me.y) &&
      (riding() !== null || !state.flying)
    ) {
      const wading = riding() === null,
        deep = wading ? depthOf(years().size) : ABOVE,
        soft = settling(me.lift, deep, wading ? sinkRate(-up, me.lift) : Math.max(0, -up) * (10 + me.lift * 0.5), dt);
      me.lift = Math.min(HIGH, up > 0 ? Math.max(to, soft) : soft);
      return;
    }
    me.lift = THREE.MathUtils.clamp(
      sinks(up < 0 ? Math.max(base, to) : to, base, up > 0 || on || state.shoots > 0 || state.trip !== null, dt),
      0,
      HIGH,
    );
  };
  const drops = (d: Drop, dt: number, wish: Wish, up: number): void => {
    const base = rest(),
      was = d.face,
      now = fallen({ ...d, vx: m.vx, vy: m.vy }, { ahead: wish.ahead, side: wish.side, look: me.look }, dt);
    if (d.act === "falls" && up > 0.1 && input.device() === "pad" && world.get().fly === "arms" && !past()) {
      state.drop = null;
      state.aloft = state.flying = true;
      state.fall = 0;
      return;
    }
    state.drop = now;
    if (d.act !== "falls") me.look = wrap(me.look + wrap(now.face - was));
    else me.look = wrap(me.look - wish.side * dt);
    Object.assign(m, { vx: now.vx, vy: now.vy, face: now.face, lean: now.bank });
    state.fall = now.vz;
    me.lift += state.fall * dt;
    if (warns(now, me.lift - base) && uni.uT.value - state.told > AGAIN * 4) {
      state.told = uni.uT.value;
      note({ symbol: "figure.fall", says: "Open the parachute", action: "jump" }, SAYS);
    }
    if (me.lift > base) return;
    const sinks = -state.fall,
      wet = drowned(me.x, me.y),
      hangs = d.act !== "falls";
    me.lift = base;
    state.drop = null;
    state.fall = 0;
    m.lean = 0;
    rumble("landing", sinks / 14, sinks / 8, 90);
    if (sinks > HARSH && !(wet && barred())) pains("landing", sinks);
    if (!hangs) return;
    if (softly(sinks)) state.soars = false;
    if (!wet || !barred()) {
      const where = WHAT.landed.kinds.find(
        (kind) =>
          kind === spot({ high: base, ice: wet && ice(me.x, me.y) !== null, lawn: onHill() && !paved(me.x, me.y) }),
      );
      if (where) happen("landed", where, fell);
    }
  };
  const off = (): void => {
    state.aloft = true;
    state.fall = 0;
    if (balloon()) {
      state.stage = null;
      return;
    }
    state.stage = { act: "off", t: 0, hard: 1 };
    state.shoots = PUSH;
  };
  const balloon = (): boolean => tiny() && world.get().fly === "arms";
  const giggles = (dt: number, up: number, base: number): void => {
    const low = barred() && drowned(me.x, me.y) ? Math.max(base, ABOVE) : base;
    powers.up = floated(powers.up, me.lift - low, up > 0.1, dt);
    powers.giggles = up > 0.1 ? 1 : 0;
    me.lift = THREE.MathUtils.clamp(me.lift + powers.up * dt, Math.min(low, me.lift + 2 * dt), HIGH);
    if (me.lift <= base + 0.02 && powers.up <= 0) {
      state.aloft = state.flying = state.flew = false;
      state.fall = powers.up = powers.giggles = 0;
    }
  };
  const asked = (): void => {
    const { asks } = sky;
    sky.asks = null;
    if (asks === "down" && state.aloft) {
      state.aloft = false;
      state.rises = null;
    }
    if (asks !== "up" || photo.left || indoors()) return;
    const base = rest();
    state.rises = me.lift - base < HOVERS ? base + HOVERS : null;
    if (world.get().fly === "arms" && me.lift <= base + 0.02) {
      state.stage = { act: "crouch", t: 0, hard: 1 };
      return;
    }
    state.aloft = true;
    state.fall = 0;
  };

  return { plunges, hangs, climbs, drops, off, giggles, asked, balloon };
};
