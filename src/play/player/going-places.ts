import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { clearOf } from "../../base/core/body-collision.ts";
import { input } from "../../base/core/controls.ts";
import { me } from "../../base/core/runtime-globals.ts";
import type { Hit } from "../../interface/browser-page/ground-cursor.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { deckAt } from "../../place/ground/bridges/bridge-decks.ts";
import { beside } from "../../place/ground/bridges/ramp-landings.ts";
import type { arrivals, Placement } from "./arrival.ts";
import type { dash, Rush, wake } from "./fast-travel.ts";
import { standing } from "./fast-travel-path.ts";
import { parked, type Vehicle } from "./move.ts";
import type { photography } from "./photo.ts";
import { brow, calm } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";
import { shore } from "./shore.ts";
import { mayEnter } from "./swim.ts";
import { airTrip, ambleTrip, directLine, roomTrip, tripBase, tripFrame } from "./trip.ts";

type Gate = NonNullable<ReturnType<Inside["porch"]>>;

const SIGHT = 260,
  SAME = 80,
  LOFTY = 14,
  JUST = 12;

interface Needs {
  m: Motion;
  ways: Ways;
  riding: () => Vehicle | null;
  indoors: () => Inside | null;
  barred: () => boolean;
  photo: ReturnType<typeof photography>;
  run: ReturnType<typeof dash>;
  touched: ReturnType<typeof wake>;
  arriving: ReturnType<typeof arrivals>;
  drowned: (x: number, y: number) => boolean;
  dry: (x: number, y: number) => boolean;
  rest: () => number;
}

export const playerGoingPlaces = (state: PlayerState, needs: Needs) => {
  const { m, ways, riding, indoors, barred, photo, run, touched, arriving, drowned, dry, rest } = needs;
  const { land, mall, fade, ice } = ways;
  const { height, wet, roof, solid, above } = land;
  const ashore = (x: number, y: number, d: number): boolean => {
    for (let s = 1; s < d; s += 1) if (drowned(me.x + ((x - me.x) * s) / d, me.y + ((y - me.y) * s) / d)) return false;
    return true;
  };
  const go = (x: number, y: number, down = true, more: Placement = {}): void => {
    const d = Math.hypot(x - me.x, y - me.y),
      end = more.lift ?? (down ? 0 : me.lift),
      base = tripBase(me, { x, y, lift: end }, more.face ?? null, more.then ?? null);
    if (state.trip?.rush && Math.hypot(state.trip.x - x, state.trip.y - y) < SAME) {
      if (!state.trip.rush.street) {
        run.shift(state.trip.rush, state.trip.t, state.trip, { x, y }, more.face ?? null, more.tilt ?? null);
        state.trip.x = x;
        state.trip.y = y;
      }
      return;
    }
    if (fade.busy()) return;
    m.down = m.jolt = 0;
    const over = d < 900 ? above(me.x, me.y, x, y) : 90,
      street = end === 0 && me.lift < LOFTY && !photo.left && !more.seen;
    if (street && (indoors() || (calm.matches && d > JUST))) {
      arriving.cut(x, y, more);
      return;
    }
    if (street && (d > SIGHT || !directLine(street, over > 1, !ashore(x, y, d)))) {
      const way = run.plan(me, { x, y }, state.eye);
      if (!way) {
        arriving.cut(x, y, more);
        return;
      }
      touched.start();
      state.trip = {
        ...base,
        long: way.lasts,
        rush: run.begin(way, { lift: me.lift, look: me.look, tilt: me.tilt }, more.face ?? null, more.tilt ?? null),
      };
      state.hop = state.fall = 0;
      return;
    }
    state.trip = airTrip(base, d, over, Boolean(more.seen));
  };
  const rushed = (dt: number, going: number, rush: Rush): void => {
    if (!state.trip) return;
    const before = run.halt(rush, state.trip);
    if (before) Object.assign(state.trip, before);
    const now = run.move(
        rush,
        state.trip.t,
        state.trip,
        (x, y, z) => {
          const deck = deckAt(x, y),
            ground = standing(height(x, y), ice(x, y) ?? wet(x, y));
          return deck !== null && Math.abs(deck - z) < Math.abs((ground ?? Infinity) - z) ? deck : ground;
        },
        dt,
      ),
      stopped = touched.called(rush.since, going, input.down.size > 0);
    Object.assign(me, { x: now.x, y: now.y, lift: now.lift, look: now.look, tilt: now.tilt });
    state.eye = now.eye;
    state.trip.t = now.t;
    Object.assign(m, parked(now.face));
    state.vx = state.vy = 0;
    state.wrote = me.look;
    if (!stopped && now.t < 1) return;
    const { then } = state.trip;
    state.trip = null;
    m.face = me.look;
    if (!stopped) then?.();
  };
  const amble = (x: number, y: number, face: number, then: (() => void) | null = null): void => {
    state.trip = ambleTrip(tripBase(me, { x, y, lift: 0 }, face, then));
  };
  const pass = (inn: Inside, gate: Gate): void => {
    const { out } = gate.door,
      inward = !indoors(),
      face = Math.atan2(inward ? -out[1] : out[1], inward ? -out[0] : out[0]),
      first = inward ? inn.outside(gate, 1.6) : inn.before(gate),
      last = inward ? inn.inner(gate) : inn.outside(gate, 2.6),
      on = () => amble(...last, face);
    if (inward) go(...first, true, { face, then: on });
    else amble(...first, face, on);
  };
  const visit = (h: Hit): void => {
    const room = indoors(),
      wall = h.kind === "wall",
      inn = mall(h.x, h.y),
      gate = wall && me.lift < 40 ? inn?.porch(h.x, h.y) : null;
    if (inn && gate) {
      pass(inn, gate);
      return;
    }
    if (room) {
      const back = wall ? 1.5 : 0,
        up = h.z + (wall ? 0 : brow()),
        [x, y] = clearOf([room.walk], h.x + h.normal[0] * back, h.y - h.normal[2] * back, up, 0.5);
      if (!room.walk.straight([me.x, me.y, (state.eye ?? 0) + me.lift], [x, y], wall ? null : h.z)) return;
      state.trip = roomTrip(
        { ...tripBase(me, { x, y, lift: 0 }, wall ? Math.atan2(h.y - y, h.x - x) : null, null), l0: 0 },
        (state.eye ?? 0) + me.lift,
        h.kind === "ground" ? h.z : (state.eye ?? 0),
      );
      return;
    }
    if (h.kind === "roof") {
      go(h.x, h.y, false, { lift: roof(h.x, h.y, h.z - (height(h.x, h.y) ?? h.z)) + 0.3 });
      return;
    }
    if (h.kind === "ground") {
      const spot = beside(solid, h.x, h.y);
      go(
        ...(drowned(...spot) && !mayEnter(riding() === null, barred()) ? (shore(...spot, drowned, dry) ?? spot) : spot),
      );
      return;
    }
    const nx = h.normal[0],
      ny = -h.normal[2];
    let back = 2;
    while (back < 7.5 && !solid(h.x + nx * (back + 1.6), h.y + ny * (back + 1.6))) back += 0.5;
    const [x, y] = beside(solid, h.x + nx * back, h.y + ny * back);
    go(x, y, true, { face: Math.atan2(h.y - y, h.x - x) });
  };
  const enter = (x: number, y: number, level: number): void => {
    const inn = mall(x, y);
    if (!inn) return;
    if (!indoors()) {
      pass(inn, inn.nearest(x, y));
      return;
    }
    visit({ x, y, z: inn.walk.story(level).floor, kind: "ground", normal: [0, 1, 0], far: 0 });
  };
  const leave = (x: number, y: number, down = true, more: Placement = {}): void => {
    if (!down) me.indoors = null;
    go(x, y, down, more);
  };
  const carried = (dt: number, going: number): void => {
    if (!state.trip) return;
    if (state.trip.rush) {
      rushed(dt, going, state.trip.rush);
      return;
    }
    if (going > 0.2 && !state.trip.firm) {
      state.trip = null;
      return;
    }
    const frame = tripFrame(state.trip, m.face, dt);
    state.trip.t = frame.t;
    Object.assign(me, frame.position);
    m.vx = m.vy = state.fall = 0;
    if (frame.velocity) Object.assign(m, frame.velocity);
    if (frame.face !== null) m.face = frame.face;
    if (frame.sight) Object.assign(me, frame.sight);
    if (state.trip.t < 1) return;
    const { then } = state.trip;
    state.trip = null;
    state.aloft = me.lift > rest() + 0.5;
    then?.();
  };

  return { go, rushed, amble, pass, visit, enter, leave, carried };
};
