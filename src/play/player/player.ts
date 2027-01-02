import * as THREE from "three";
import { cityOf } from "../../base/city-styles/city.ts";
import {
  around,
  type Body,
  type Box,
  clearOf,
  type Post,
  postStops,
  type Standing,
  wallsNear,
} from "../../base/core/body-collision.ts";
import { cheat } from "../../base/core/cheat-code.ts";
import { input } from "../../base/core/controls.ts";
import { happen, WHAT } from "../../base/core/game-events.ts";
import { past } from "../../base/core/old-city-check.ts";
import { CELL, me, still, uni, wrap } from "../../base/core/runtime-globals.ts";
import { HEAD, tall } from "../../base/core/solid-registry.ts";
import { hush, note, see } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { borrows, flight, passing } from "../../base/drawing/view-distance.ts";
import { spare } from "../../base/quality/settings.ts";
import type { Hit } from "../../interface/browser-page/ground-cursor.ts";
import { hallowed } from "../../life/aircraft/abandoned-aircraft.ts";
import { stunts as aerial, aerobatic, over as follows } from "../../life/aircraft/aerobatics.ts";
import { open as airy, back as home, turned as kept } from "../../life/aircraft/airspace-limits.ts";
import { row as blast, bursts, type Into, quakes, sizeOf, sooted } from "../../life/aircraft/crash-explosions.ts";
import { breaks, crafts, type Helm, type Run, next as rolled } from "../../life/aircraft/flying-physics.ts";
import { HELI, KINDS as JETS } from "../../life/aircraft/helicopter-kinds.ts";
import { jet, jets } from "../../life/aircraft/parked-aircraft.ts";
import { taxied } from "../../life/aircraft/taxi-collision.ts";
import { thronged } from "../../life/events/crowd-days/crowd-areas.ts";
import { tumbling } from "../../life/physics/city-physics-bridge.ts";
import { scene } from "../../life/physics/fallen-bodies.ts";
import type { Lying } from "../../life/physics/player-ragdoll.ts";
import { lost, seat, weightOf } from "../../life/traffic/vehicle-weight.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { inner, lidAt } from "../../place/buildings/passages/index.ts";
import type { DeckWalls } from "../../place/ground/bridges/bridge-builder.ts";
import { bellyAt, deckAt } from "../../place/ground/bridges/bridge-decks.ts";
import { raised } from "../../place/ground/bridges/raised-surfaces.ts";
import { beside } from "../../place/ground/bridges/ramp-landings.ts";
import type { Block } from "../../place/ground/city-blocks/block.ts";
import type { Terrain } from "../../place/ground/city-blocks/terrain.ts";
import { cheeks, climbing } from "../../place/ground/house-steps/index.ts";
import { stairAt } from "../../place/ground/stairs/index.ts";
import { spiralAt, tight } from "../../place/ground/stairs/spiral-stairs.ts";
import { down, held, roofAt } from "../../place/ground/underground/index.ts";
import { narrows } from "../../place/nature/water/lock-gates.ts";
import { chute } from "../../place/sport/ice-cross/track-lane.ts";
import { offered, type Seat } from "../../place/street/sitting/seat-registry.ts";
import { strides, tiny, years, young } from "../character/current-character.ts";
import { glass } from "../drinking/drink-state.ts";
import { aims, drifts, leans, softens } from "../drinking/rules.ts";
import { emotes, onHill } from "../emotes/index.ts";
import { sky } from "../flying/balloon-controls.ts";
import { type Buoy, warmed, windAt } from "../flying/balloon-physics.ts";
import { CRASH, type Fly, flown, flyers, glides, hurts, paceAt } from "../flying/flight-physics.ts";
import { CROUCH, dips, FADES, kneels, lands, later, PUSH, TAPS } from "../flying/landing-stages.ts";
import {
  type Drop,
  dropped,
  next as fallen,
  jumps,
  opened,
  opens,
  packed,
  softly,
  spot,
  warns,
} from "../flying/parachute-rules.ts";
import { made } from "../police/car-makes.ts";
import { health } from "../police/health.ts";
import { knocked } from "../rides/collision-bounce.ts";
import { type Footing, waits } from "../rides/surface-needs.ts";
import { feet, ridden, trained } from "../skills/index.ts";
import { lost as loses, slides } from "../tricks/bail-slide.ts";
import { tricks } from "../tricks/index.ts";
import { type Now, stops, type Trick, thrownBy } from "../tricks/rules.ts";
import { deeds as stunts } from "../tricks/trick-rewards.ts";
import { aces, NONE as RESTS } from "./aerobatics.ts";
import { arrivals, type Placement } from "./arrival.ts";
import { articulatedAngle } from "./articulation.ts";
import { backing, heading, looksBack } from "./backing.ts";
import { againstBoxes } from "./box-contact.ts";
import { over } from "./bridge-levels.ts";
import { flanks } from "./camera-collision.ts";
import { rig, type Shot } from "./camera-rig.ts";
import { overrideShot, seatedShot, travelShot } from "./camera-shot.ts";
import { type Far, zooms } from "./camera-zoom.ts";
import { atCar, atPost, atWall, bumped, type Contact, type Held } from "./contact.ts";
import {
  type Facts as Afoot,
  crouch,
  crouched,
  dip,
  rises as gotUp,
  next as lowered,
  lying,
  settles,
  slid,
  slopes,
  tapped,
  UPRIGHT,
} from "./crouch.ts";
import { batter, taken, wears, worn } from "./current-vehicle.ts";
import { eased, limps } from "./damaged-handling.ts";
import { leaving } from "./dismount-request.ts";
import { dogTeam } from "./dog-team.ts";
import { type Footing as FallFooting, fell as fallFrom } from "./fall-detection.ts";
import { dash, type Rush, wake } from "./fast-travel.ts";
import { standing } from "./fast-travel-path.ts";
import { flightRow, flightSeat, flightView } from "./flight-view.ts";
import { brush } from "./foliage-contact.ts";
import { gaze } from "./gaze.ts";
import { icy, SEATED as SAT_BY, glide as slipped, slips, heads as veers } from "./glide.ts";
import { gripOn, onto } from "./grip.ts";
import { groundChecks } from "./ground.ts";
import { rumble } from "./haptics.ts";
import { eyes, knees } from "./head-bob.ts";
import { hold } from "./held-item.ts";
import { hullOf, ON_FOOT } from "./hull.ts";
import { type Air, PULL } from "./leaps.ts";
import {
  build,
  crowdPace,
  G,
  type Motion,
  parked,
  roll,
  rowOn,
  rows,
  steered,
  steps,
  type Vehicle,
  type Wheels,
  type Wish,
  walk,
} from "./move.ts";
import { nearbyScene } from "./nearby.ts";
import { photography } from "./photo.ts";
import { startState } from "./player-state.ts";
import { rules as able, floated, powers, sneezed, sneezing, through, still as unpowered } from "./powers.ts";
import { rideFooting } from "./ride-footing.ts";
import type { Fade } from "./screen-fade.ts";
import seatingRows from "./seating.json" with { type: "json" };
import { seating, sunk } from "./seating.ts";
import { settling, shore, sinks } from "./shore.ts";
import shots from "./shots.json" with { type: "json" };
import { shoved, turned as spun, type Twist } from "./shoved.ts";
import { SITS, satAt, small } from "./shrink-state.ts";
import { squeezes } from "./squeeze.ts";
import { storeys } from "./storeys.ts";
import { depthOf, mayEnter, mayLeave, sinkRate, swimPace } from "./swim.ts";
import { carries, gradual, NEAR, reaches, SOLE, STEP, steep, strolls, treads, underfoot } from "./treads.ts";
import { airTrip, ambleTrip, directLine, roomTrip, tripBase, tripFrame } from "./trip.ts";
import { flat, since as rising, rises as stands, type Tumble, thrown, tumbles, gets as upAgain } from "./tumble.ts";
import { pilot, wished } from "./vehicle-input.ts";
import { heldOff, hides, NOSE, noseOff, offStands, passes, standsIn, stature } from "./wall-clearance.ts";

type Gate = NonNullable<ReturnType<Inside["porch"]>>;
interface Ways {
  blocks: Map<string, Block>;
  land: Terrain;
  foots: (x: number, y: number) => number | null;
  camera: THREE.PerspectiveCamera;
  mall: (x?: number, y?: number) => Inside | null;
  rides: () => Iterable<Standing<Box>>;
  named: (box: Box) => string;
  yields: (box: Box, dx: number, dy: number) => number;
  clashes?: (
    box: Box,
    him: { vx: number; vy: number; face: number; spin: number },
    at: { x: number; y: number },
    n: { x: number; y: number },
  ) => { vx: number; vy: number; spin: number } | null;
  decks: DeckWalls;
  people: () => Iterable<{ x: number; y: number; z?: number }>;
  walks: Promise<number[][]>;
  far: (x: number, y: number) => number | null;
  ready: (x: number, y: number) => boolean;
  fade: Fade;
  ice: (x: number, y: number) => number | null;
  paved: (x: number, y: number) => Footing | null | undefined;
}
const calm = matchMedia("(prefers-reduced-motion: reduce)"),
  steady = (): boolean => calm.matches,
  LEVEL = { up: 0, left: 0 },
  SURE: readonly [number, number] = [0, 0];
const GIVEN = 90,
  SAYS = 4200,
  SAGS = -0.2,
  COMES = { soon: 3, most: 1.8, after: 0.4 },
  HEADS = {
    nods: 0.8,
    leans: 0.4,
    soon: 9,
    low: 0.24,
  },
  TAP = 0.25,
  TAPPED = 0.3,
  TRIPS = 0.18,
  SPRINGS = 1.5,
  OVER = 0.3,
  HUSH = 250,
  OFF = 2,
  CABIN = 1.5,
  STEP_UP = 0.35,
  HARD = 2,
  SIGHT = 260,
  SAME = 80,
  LOFTY = 14,
  JUST = 12,
  LEAP = Math.sqrt(2 * PULL * 1.2),
  EYES = 1.7,
  HIGH = 260,
  STUCK = 0.6,
  ROOM = 0.3,
  LOW = 2.5,
  ABOVE = 1.2,
  PATIENCE = 0.7,
  DROP = 0.35,
  EDGE = 1.2,
  SINK = 45,
  HARSH = 8,
  HOVERS = 4.2,
  LIFTS = 1.8,
  AGAIN = 1.5,
  RECOIL = 0.25,
  CLEARS = 9,
  KNOCKS = 3,
  SWUNG = 0.75,
  FALLING = 4,
  SEATED = 0.78,
  GLIDE = { ...rows.walk, gain: 3, ease: 4 },
  AIRS = { ...rows.walk, gain: 1.5, ease: 0.2 },
  RED = 0.2,
  PUSHED = 6,
  BELOW = 2,
  LAME = 0.3,
  LENS = { ...rows.walk, gain: 2.2, ease: 3 };
const brow = (): number => EYES * years().size;
const SMALL = { kind: 2, coat: RED };
export type Player = ReturnType<typeof player>;
seat.of = () => taken.now;
export const player = ({
  blocks,
  land,
  camera,
  mall,
  rides,
  named,
  yields,
  clashes,
  decks,
  people,
  walks,
  far,
  ready,
  fade,
  ice,
  paved,
  foots,
}: Ways) => {
  const { at, coming, height, wet, solid, roof, above, posts, clearSpot } = land;
  const m: Motion = parked(me.look),
    view = rig(camera),
    near: number[] = [];
  const springs = knees();
  const state = startState();
  let fell = 0,
    knows = false;
  let behind: Far = { far: 1, owed: 0, eyes: false };
  let boost = 0,
    pace = rows.walk.cruise,
    within = 0,
    afloat = 0,
    quiet = 0,
    since = 0;
  const steer = pilot();
  let against: Held[] = [];
  const wavers = { side: 0, up: 0 };
  const heads = { nods: 0, leans: 0 };
  let rise = 0,
    crashed = -Infinity,
    bound = false,
    mute = false,
    smash: {
      t: number;
      x: number;
      y: number;
      z: number;
      tilt: number;
      shot: Shot;
    } | null = null,
    warned = -Infinity;
  let takes = NEAR,
    strolled = false,
    roofed = false,
    sank = 0;
  const sight = gaze();
  let slipping = 0;
  const shotOf = (ride: Vehicle): Shot => {
    const on = taken.now;
    return ((on?.ride === ride ? (shots.of as Partial<Record<string, string>>)[on.model] : undefined) ??
      own(ride).shot) as Shot;
  };
  let flightCamera = flightView();
  const footing = rideFooting();
  let narrow = false;
  const indoors = () => (me.indoors === null || me.indoors === undefined ? null : mall());
  const own = (ride: Vehicle): Wheels => {
    const on = taken.now?.ride === ride ? taken.now : null,
      row = rowOn(ride, footing.now, on?.model);
    const now = ridden(ride, on ? made(row, on.model, on.paint) : row);
    const pulls = ride === lost.ride ? eased(now, 1 + lost.kilos / weightOf(ride)) : now;
    return worn.flat ? limps(pulls) : pulls;
  };
  const riding = (): Vehicle | null => {
    const { ride } = world.get();
    return ride === "walk" ||
      photo.left ||
      state.spilt ||
      narrow ||
      indoors() ||
      (me.lift < 3 && thronged(me.x, me.y)) ||
      (rows[ride].later && past() && !cheat.on) ||
      (rows[ride].needs &&
        (waits(rows[ride].needs, uni.uSeason.value.x) !== null || (rows[ride].ground && footing.now === null)))
      ? null
      : ride;
  };
  const run = dash(walks, spare, {
      height,
      far,
      deck: deckAt,
      solid,
      known: (x, y) => at(x, y) !== undefined,
      above,
      ready,
      clearSpot,
      ice,
      wet,
    }),
    touched = wake();
  const place = (x: number, y: number, { face, tilt, lift }: Placement): void => {
    jets.drops(dry);
    sitting.clear();
    arriving.clear();
    state.trip = null;
    me.indoors = null;
    const deck = deckAt(x, y),
      ground = run.ground(x, y);
    state.eye = deck ?? ground;
    state.planted = [x, y];
    Object.assign(me, { x, y, lift: lift ?? 0, look: face ?? me.look, tilt: tilt ?? 0.02 });
    Object.assign(m, parked(me.look));
    state.hop = state.fall = state.vx = state.vy = 0;
    state.descent = null;
    state.drop = null;
    state.aloft = me.lift > 0;
    state.wrote = me.look;
    view.jump();
  };
  const freed = (x: number, y: number, { face }: Placement): boolean => {
    if (!solid(me.x, me.y) || deckAt(me.x, me.y) !== null) return false;
    const [a, b] = clearSpot(x, y);
    Object.assign(me, { x: a, y: b, look: face ?? Math.atan2(y - b, x - a) });
    m.face = state.wrote = me.look;
    state.planted = [a, b];
    view.jump();
    return true;
  };
  const arriving = arrivals(fade, { place, settled: run.settled, freed });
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
  const closer = (out: number): void => {
    if (photo.left) {
      photo.adjust(Math.exp(out));
      return;
    }
    const { camera } = world.get(),
      eyes = camera === "eyes";
    behind = zooms(behind.eyes === eyes ? behind : { ...behind, owed: 0, eyes }, out);
    if (behind.eyes !== eyes) world.set({ camera: behind.eyes ? "eyes" : "shoulder" });
  };
  const standable = (x: number, y: number): boolean => {
    const room = indoors(),
      clear = (all: readonly Post[]): boolean =>
        all.every(
          (p) =>
            !postStops(p, { floor: state.eye, up: me.lift, high: upright() }) ||
            Math.hypot(p.x - x, p.y - y) > p.r + ROOM,
        );
    if (room) return room.ground(x, y, state.eye ?? 0) !== null && clear(standsIn(room, x, y, state.eye ?? 0));
    return (
      !solid(x, y) &&
      !(barred() && drowned(x, y) && !mayEnter(riding() === null, barred())) &&
      Math.abs(surface(x, y, (state.eye ?? 0) + me.lift) - (state.eye ?? 0)) < STEP_UP &&
      clear(posts(x, y, 1))
    );
  };
  const ground = {
    get eye() {
      return state.eye;
    },
    set eye(z) {
      state.eye = z;
    },
    indoors: () => Boolean(indoors()),
    standable,
    surface: (x: number, y: number, z: number) => surface(x, y, z),
  };
  const sitting = seating(me, m, ground, steady),
    photo = photography(me, m, ground, brow);
  const sit = (to: Seat | null): boolean => {
    if (
      to &&
      (sitting.now || photo.left || state.trip || state.fling || riding() || state.eye === null || me.lift > 0.5)
    )
      return false;
    const sat = sitting.sit(to);
    if (to && sat) state.hop = 0;
    return sat;
  };
  const stopFalling = (): void => {
    state.fall = 0;
  };
  const headroom = (): number => {
    const z = (state.eye ?? 0) + me.lift,
      lids = indoors() ? [] : [lidAt(me.x, me.y, z), roofAt(me.x, me.y, z)];
    return Math.min(tall.under(me.x, me.y, z) + HEAD - z, ...lids.map((lid) => (lid === null ? Infinity : lid - z)));
  };
  const level = (): boolean =>
    indoors() !== null || lying(slopes((x, y) => surface(x, y, (state.eye ?? 0) + me.lift + 1), me.x, me.y, m.face));
  const afoot = (runs = false): Afoot => ({
    may:
      !photo.left &&
      !state.trip &&
      !sitting.now &&
      !state.fling &&
      !state.drop &&
      !state.flying &&
      !state.aloft &&
      !state.jumped &&
      !hold.down &&
      !bound &&
      state.blown === null &&
      jet.now === null &&
      riding() === null &&
      state.stage?.act !== "crouch" &&
      !emotes.stands() &&
      me.lift - rest() < (state.squat.down ? EDGE : STEP_UP),
    room: headroom(),
    lies: (state.squat.flat || state.squat.press !== null) && emotes.now() === null && level(),
    runs,
    holds: input.pushed("crouch") || input.pushed("close"),
  });
  const bows = (): number => (photo.left ? 0 : dip(state.squat, crouched().slides, brow()));
  const crouches = (): boolean => {
    const was = state.squat;
    state.squat = tapped(state.squat, afoot(), m);
    if (state.squat.down && !was.down) input.walks();
    if (state.squat.slide) rumble("landing", 0.25, 0.35, crouch.slide.lasts * 600);
    return was.down || state.squat.down;
  };
  const lowers = (dt: number, runs: boolean): void => {
    const was = state.squat,
      facts = afoot(runs);
    state.squat = lowered(state.squat, facts, dt);
    if (!was.press || state.squat.press || !state.squat.down || state.squat.flat) return;
    if (!facts.holds && was.press.up) note({ symbol: "", says: "Too low to stand up here" }, SAYS);
    if (facts.holds && emotes.now() === null && !facts.lies)
      note({ symbol: "", says: "Too steep to lie down here" }, SAYS);
  };
  const stunt = (ride: Vehicle): Now => {
    const [ax, ay] = input.stick("look"),
      [bx, by] = input.stick("walk"),
      pad = input.device() === "pad",
      brakes = pad ? input.hold("sink") > 0.5 : by < -0.3,
      way: [number, number] = Math.hypot(ax, ay) > 0.3 ? [ax, ay] : [bx, brakes ? 1 : pad ? Math.min(0, by) : 0];
    return { ride, speed: Math.hypot(m.vx, m.vy), air: me.lift > rest() + 0.03, hop: input.hold("jump") > 0.5, way };
  };
  const hops = (): void => {
    if (!state.hop && !state.trip) {
      state.hop = 0.001;
      state.jumped = true;
      if (state.stage?.act === "crouch") state.stage = null;
      state.leap = LEAP * Math.sqrt(trained("running", "jump") * years().hop);
      happen("jumped");
    }
  };
  const bounds = (high: number): void => {
    if (me.lift > rest() + 0.02 || m.down) return;
    state.fall = Math.sqrt(2 * G * high);
    me.lift += 0.01;
    rumble("jump", 0.1, 0.25, 60);
  };
  const spills = (row: Trick, ride: Vehicle): void => {
    const [keeps, up] = thrownBy(row),
      { vx: sx, vy: sy } = m;
    state.spilt = loses(
      ride,
      { x: me.x, y: me.y, z: (state.eye ?? 0) + rest(), face: m.face, vx: sx, vy: sy },
      m.lean < 0 ? -1 : 1,
    );
    if (!throws(sx * keeps, sy * keeps, up, undefined, false, true)) state.spilt = null;
  };
  const jump = () => {
    if (state.blown !== null) return true;
    const ride = riding();
    if (jet.now && !photo.left) return aces.hops(input.stick("walk")[0]);
    if (photo.left) return false;
    if (state.drop) {
      if (state.drop.act === "falls") {
        state.drop = opened(state.drop);
        hush();
        rumble("wind", 1, 1, 420);
      }
      return true;
    }
    if (sitting.now?.seat.on?.rings && offered.within) {
      sitting.now.seat.on.rings();
      return true;
    }
    if (sitting.now) {
      if (sitting.now.seat.on?.open === false && offered.within) sitting.now.seat.on.tries = true;
      else sit(null);
      return true;
    }
    if (ride && !m.down && tricks.press(stunt(ride))) return true;
    if (ride && (own(ride).engine || own(ride).motor)) {
      state.taps = own(ride).motor ? uni.uT.value : null;
      return true;
    }
    if (ride) {
      bounds(own(ride).hop);
      return true;
    }
    if (me.lift > rest() + NEAR) return false;
    if (state.squat.flat) {
      state.squat = gotUp(state.squat, { room: headroom() });
      return true;
    }
    if (state.squat.down && headroom() < crouch.stands) return true;
    hops();
    return true;
  };
  const plunges = (): void => {
    state.drop = dropped(m.vx, m.vy, state.fall, m.face);
    fell = me.lift;
    state.told = -Infinity;
    state.aloft = state.flying = state.flew = false;
    state.rises = null;
    state.stage = null;
    state.hop = state.shoots = state.heat = 0;
  };
  const bail = (): boolean => {
    const { fly } = world.get(),
      own = jet.now;
    if (
      photo.left ||
      state.trip ||
      state.drop ||
      sitting.now ||
      state.fling ||
      riding() ||
      indoors() ||
      !(own ? !jet.run.down : state.flying) ||
      !jumps(fly, past())
    )
      return false;
    if (me.lift - rest() < opens.least) {
      note({ symbol: "", says: "Too low to jump" }, SAYS);
      return true;
    }
    const z = (state.eye ?? 0) + me.lift,
      craft = own ?? (fly === "plane" ? SMALL : null),
      v = Math.hypot(m.vx, m.vy),
      way = m.face;
    state.fall = Math.min(0, own ? jet.run.up : rise) - PUSHED;
    if (craft) {
      const [ahead, aside] = JETS[craft.kind].door;
      jets.flees(
        { x: me.x, y: me.y, z, v: own ? jet.run.v : v, face: way, pitch: own ? jet.run.pitch : 0, bank: m.lean },
        craft,
        (x, y) => {
          const r = roof(x, y),
            g = height(x, y);
          return g === null ? null : g + Math.max(0, r);
        },
      );
      me.x += Math.cos(way) * ahead - Math.sin(way) * (aside + 1);
      me.y += Math.sin(way) * ahead + Math.cos(way) * (aside + 1);
      me.lift -= BELOW;
    }
    if (!past()) world.set({ fly: "arms" });
    plunges();
    rumble("wind", 0.7, 0.5, 260);
    return true;
  };
  const pains = (kind: "landing" | "crash", much: number): void => {
    if (!young()) happen("hurt", kind, much);
    else if (!riding()) small.sat ??= 0;
  };
  const rest = (): number =>
    indoors()
      ? 0
      : carries(state.aloft ? roof(me.x, me.y) : underfoot(roof, me.x, me.y, me.lift, takes), me.lift, takes);
  const upright = (): number => brow() - photo.low - bows();
  const frame = (climb = 0): Body =>
    stature({
      eye: state.eye ?? 0,
      roof: rest(),
      lift: me.lift,
      hop: state.hop,
      high: upright(),
      climb,
      rides: riding() !== null,
    });
  const falls = (dt: number, base: number): void => {
    state.fall = Math.max(-SINK, state.fall - (state.jumped ? PULL : G) * dt);
    me.lift += state.fall * dt;
    if (me.lift > base) return;
    me.lift = base;
    comesDown(-state.fall);
  };
  const comesDown = (speed: number): void => {
    state.fall = 0;
    if (speed > 2) rumble("landing", speed / 14, speed / 8, 90);
    if (speed > HARSH && !drowned(me.x, me.y)) pains("landing", speed);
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
  const meets = (
    contact: (at: { x: number; y: number; vx: number; vy: number }) => Contact | null,
    ahead = 0,
  ): boolean => {
    if (!riding() || !ready(me.x, me.y)) return false;
    const c = contact({ x: me.x + Math.cos(m.face) * ahead, y: me.y + Math.sin(m.face) * ahead, vx: m.vx, vy: m.vy });
    if (c) state.touches.push(c);
    return c !== null;
  };
  const meetsWall = (): void => {
    const ride = riding(),
      tall = frame(),
      wall = (at: { x: number; y: number; vx: number; vy: number }) =>
        atWall(wallsNear(nearby.walls, at.x, at.y, tall), at);
    if (!ride) return;
    const nose = Math.max(0, own(ride).long - NOSE);
    for (const ahead of [nose, 0, nose + 1]) if (meets(wall, ahead)) return;
  };
  const struck = (nx: number, ny: number): boolean => {
    const ride = riding();
    if (!ride) return false;
    knocked(own(ride).knock, m, nx, ny, own(ride).limit?.down);
    return true;
  };
  const yielding = (x: number, y: number): void => {
    const dx = me.x - x,
      dy = me.y - y,
      far = Math.hypot(dx, dy);
    if (far < 1e-4 || struck(dx / far, dy / far)) return;
    const into = (m.vx * dx + m.vy * dy) / far;
    if (into >= 0) return;
    m.vx -= (dx / far) * into;
    m.vy -= (dy / far) * into;
  };
  const bump = (dt: number, room: Inside | null): void => {
    const inn = mall(),
      ride = riding(),
      x = me.x,
      y = me.y,
      lane =
        state.trip || photo.left
          ? null
          : (inn?.lane(x, y, (state.eye ?? 0) + me.lift) ?? chute.lane(x, y, (state.eye ?? 0) + me.lift));
    if (state.eye === null || (state.trip && (state.trip.rush || state.trip.t < 0.97)) || (me.indoors != null && !inn))
      return;
    if (lane) {
      [me.x, me.y] = lane.hold(x, y);
      within = 0;
      return;
    }
    if (room && !me.lift) room.carry(dt, state.eye);
    const tall = frame(),
      close =
        room || tight(me.x, me.y) || narrows(me.x, me.y) || climbing(me.x, me.y) || inn?.mouth(me.x, me.y) === true;
    if (!inn?.faces(me.x, me.y)) [me.x, me.y] = heldOff(nearby.walls, me, tall, Boolean(close));
    if (ride) [me.x, me.y] = noseOff(nearby.walls, me, tall, m.face, own(ride).long);
    if (me.x !== x || me.y !== y) meetsWall();
    const wx = me.x,
      wy = me.y;
    const was = { vx: m.vx, vy: m.vy };
    if (room)
      [me.x, me.y] = offStands(room, [x, y], me, { floor: state.eye, up: me.lift + state.hop, high: upright() });
    if (!room) {
      const { met, touch } = againstBoxes(me, m, {
        boxes: nearby.boxes,
        hull: () => (ride ? hullOf(own(ride)) : ON_FOOT),
        yields,
      });
      if (me.x !== wx || me.y !== wy) meets((at) => atCar(me.x - wx, me.y - wy, at, met ? named(met) : undefined));
      meets((at) => atPost(nearby.posts, at, me.lift + state.hop));
      yielding(x, y);
      const got =
        met && touch && ride && own(ride).draw === "motor"
          ? clashes?.(met, { ...was, face: m.face, spin: twist.spin }, touch.at, touch.n)
          : null;
      if (got) {
        Object.assign(m, was);
        shoved(m, twist, got);
      }
      const past = brush(nearby.posts, { x: me.x, y: me.y, vx: m.vx, vy: m.vy, face: m.face }, dt);
      const ex = past.vx - m.vx,
        ey = past.vy - m.vy,
        lost = Math.hypot(ex, ey),
        trunk = lost >= HARD && struck(ex / lost, ey / lost);
      if (ride) {
        me.look += past.face - m.face;
        m.face = past.face;
      }
      Object.assign(me, { x: past.x, y: past.y });
      if (!trunk) Object.assign(m, { vx: past.vx, vy: past.vy });
    }
    within =
      !room &&
      me.lift < 3 &&
      !state.trip &&
      !photo.left &&
      !inn?.mouth(me.x, me.y) &&
      solid(me.x, me.y) &&
      roof(me.x, me.y) > over(height(me.x, me.y), deckAt(me.x, me.y), (state.eye ?? 0) + me.lift, me.lift)
        ? within + dt
        : 0;
    if (within > STUCK) {
      within = 0;
      go(...clearSpot(me.x, me.y), true, { seen: true });
    }
  };
  const floats = (): boolean => {
    const ride = riding();
    return ride !== null && own(ride).floats;
  };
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
  const { surface, dry, onIce, drowned } = groundChecks(
    land,
    {
      spiral: spiralAt,
      deck: deckAt,
      ice,
      far,
      track: (x, y, z) => chute.lane(x, y, z) !== null,
    },
    {
      get eye() {
        return state.eye;
      },
      get lift() {
        return me.lift;
      },
      floats,
    },
  );
  const halls = storeys(me, () => ({
    eye: state.eye,
    hop: state.hop,
    high: upright(),
    firm: riding() !== null || photo.left !== null,
  }));
  const floor = (room: Inside | null): number => {
    const lane =
      state.trip?.z0 === undefined
        ? (mall()?.lane(me.x, me.y, (state.eye ?? 0) + me.lift) ??
          (room ? null : chute.lane(me.x, me.y, state.eye === null ? Infinity : state.eye + me.lift)))
        : null;
    if (lane) return lane.floor(me.x, me.y);
    if (room) return halls.floor(room, state.trip);
    return surface(me.x, me.y, state.eye === null ? Infinity : state.eye + me.lift);
  };
  const barred = (): boolean => !floats() && !photo.left && !indoors() && uni.uSeason.value.x < 0.5;
  const floating = (dt: number, up: number): void => {
    if (
      state.trip ||
      !barred() ||
      (riding() === null && !state.flying) ||
      me.lift > ABOVE + 0.4 ||
      up > 0.1 ||
      !drowned(me.x, me.y)
    ) {
      afloat = 0;
      return;
    }
    afloat += dt;
    if (afloat < PATIENCE) return;
    afloat = 0;
    const spot = shore(me.x, me.y, drowned, dry);
    if (spot) go(...spot, true, { seen: true, face: Math.atan2(spot[1] - me.y, spot[0] - me.x) });
  };
  const GUARDS = { ...rows.walk, ...rows.skates.guards };
  const laced = (): boolean => {
    const { ride } = world.get();
    return (
      ride === "skates" &&
      footing.now === null &&
      !photo.left &&
      !indoors() &&
      waits(rows.skates.needs, uni.uSeason.value.x) === null
    );
  };
  const free = (a: number, b: number, room: Inside | null, climb: number): boolean => {
    if (mall()?.lane(a, b, (state.eye ?? 0) + me.lift) ?? (room ? null : chute.lane(a, b, (state.eye ?? 0) + me.lift)))
      return true;
    if (room) return halls.free(room, a, b);
    if (coming(a, b)) return false;
    const ride = riding(),
      onFoot = ride === null;
    if (
      me.lift < (ride ? own(ride).leap : 1) &&
      drowned(a, b) &&
      !drowned(me.x, me.y) &&
      !mayEnter(onFoot && !state.flying, barred())
    )
      return false;
    if (onFoot && !state.flying && drowned(me.x, me.y) && !drowned(a, b) && !mayLeave(onFoot, dry(a, b))) return false;
    const jumps = room || ride ? 0 : state.hop,
      lift = me.lift + jumps,
      top = (state.eye ?? 0) + lift;
    const open = passes(
      (x, y) =>
        roof(x, y) > over(height(x, y), deckAt(x, y), top, lift) + climb &&
        !(onFoot && gradual(roof, me, x, y)) &&
        !down(x, y, top) &&
        !mall()?.mouth(x, y),
      me.x,
      me.y,
      a,
      b,
    );
    if (open || !onFoot || state.flying) return open;
    return squeezes(wallsNear(nearby.walls, a, b, frame(climb)), [me.x, me.y], [a, b]);
  };
  const dogs = dogTeam(me, m, {
    get eye() {
      return state.eye;
    },
    get boxes() {
      return nearby.boxes;
    },
    posts,
    surface,
    free: (x, y) => free(x, y, null, 0),
  });
  const settle = (dt: number, room: Inside | null, ride: Vehicle | null): void => {
    const ground = floor(room);
    if (state.eye === null || state.skated !== null) {
      state.eye = ground;
      me.lift = state.skated ?? me.lift;
      return;
    }
    if (state.planted && !room && me.x === state.planted[0] && me.y === state.planted[1] && me.lift < LOW) {
      state.eye = surface(me.x, me.y, Infinity);
      return;
    }
    state.planted = null;
    const was = state.eye,
      flying = ride ? me.lift > rest() + 0.05 : false;
    if (
      !state.trip &&
      (ride
        ? flying || was - ground > DROP
        : !photo.left && !state.aloft && (me.lift > rest() + 0.05 || was - ground > EDGE))
    ) {
      state.eye = ground;
      me.lift = Math.max(0, me.lift + was - ground);
    } else state.eye += (ground - state.eye) * (1 - Math.exp(-(ride ? own(ride).follow : 9) * dt));
    if (photo.left) me.lift = Math.max(0, me.lift + was - state.eye);
  };
  const wheels = (dt: number, ride: Vehicle, wish: Wish, most: number): void => {
    const row: Wheels = own(ride),
      base = rest(),
      face = m.face,
      c = Math.cos(face),
      s = Math.sin(face);
    state.skated = ride === "skates" ? chute.skates(m, me, wish, (state.eye ?? 0) + me.lift, dt) : null;
    if (state.skated !== null) {
      state.fall = 0;
      me.look += wrap(m.face - face);
      if (quiet > 0.9) me.look += wrap(m.face - me.look) * (1 - Math.exp(-1.6 * dt));
      return;
    }
    if (me.lift > base + 0.02 || state.fall > 0) {
      falls(dt, base);
      return;
    }
    me.lift = base;
    state.fall = 0;
    const z = (state.eye ?? 0) + me.lift,
      slope =
        base || state.eye === null
          ? 0
          : THREE.MathUtils.clamp(
              (surface(me.x + c * 0.9, me.y + s * 0.9, z) - surface(me.x - c * 0.9, me.y - s * 0.9, z)) / 1.8,
              -0.25,
              0.25,
            );
    const upright = !m.down;
    const hold = gripOn({
      snow: uni.uSeason.value.x,
      wet: uni.uWet.value,
      ice: onIce(me.x, me.y),
      glaze: uni.uIce.value,
      speed: Math.hypot(m.vx, m.vy),
    });
    roll(row.engine ? { ...row, engine: onto(row.engine, hold) } : row, m, wish, { slope, most }, dt);
    spun(m, twist, dt);
    if (upright && m.down) rumble("tip", 1, 1, 320);
    const turned = wrap(m.face - face),
      speed = Math.hypot(m.vx, m.vy);
    const swung = ride && own(ride).engine && speed > 3 ? m.drift * SWUNG : 0;
    me.look += turned * (1 - swung);
    since =
      row.engine && world.get().camera !== "eyes"
        ? backing(since, m.vx * Math.cos(m.face) + m.vy * Math.sin(m.face), dt)
        : 0;
    if ((speed > 1.2 || since) && (quiet > 0.9 || swung))
      me.look +=
        wrap(m.face + looksBack(since) + wrap(heading(m.vx, m.vy, m.face) - m.face) * swung - me.look) *
        (1 - Math.exp(-(quiet > 0.9 ? 2.4 : 1.2) * dt));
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
  const crashes = (lost: number): boolean => {
    const now = performance.now() / 1000;
    if (lost < CRASH || now - crashed < AGAIN) return false;
    crashed = now;
    rumble("wall", 1, 1, 260);
    pains("crash", hurts(lost));
    return true;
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
  const bolts = (room: Inside | null, ride: Vehicle | null, wish: Wish): void => {
    const { walls: thin } = able;
    if (
      !tiny() ||
      !wish.hurry ||
      room ||
      ride ||
      state.trip ||
      sitting.now ||
      photo.left ||
      state.fling ||
      state.drop ||
      state.aloft ||
      powers.holds ||
      small.led ||
      small.sat !== null ||
      me.lift > 0.5 ||
      state.eye === null ||
      Math.hypot(wish.ahead, wish.side) < 0.5
    )
      return;
    const top = state.eye + me.lift,
      way = m.face,
      walled = (x: number, y: number): boolean =>
        roof(x, y) > over(height(x, y), deckAt(x, y), top, me.lift) && !down(x, y, top),
      meets = (nose: number): boolean => walled(me.x + Math.cos(way) * nose, me.y + Math.sin(way) * nose);
    if (walled(me.x, me.y) || ![0.8, 1.2, 1.6, 2].some(meets)) return;
    const far = through(
      walled,
      (x, y) => ((drowned(x, y) && !mayEnter(riding() === null, barred())) || coming(x, y) ? null : foots(x, y)),
      me,
      way,
    );
    if (far === null) return;
    state.trip = {
      ...tripBase(me, { x: me.x + Math.cos(way) * far, y: me.y + Math.sin(way) * far, lift: 0 }, null, null),
      long: far / thin.pace,
      firm: true,
    };
    happen("power", "wall");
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
  const laid = (): void => {
    for (let d = 0; d < 90; d += 3)
      for (let k = 0; k < 12; k += 1) {
        const a = m.face + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6),
          x = me.x + Math.cos(a) * d,
          y = me.y + Math.sin(a) * d;
        if (dry(x, y) && !(barred() && drowned(x, y) && !mayEnter(riding() === null, barred()))) {
          me.x = x;
          me.y = y;
          return;
        }
      }
  };
  const watches = (): void => {
    if (state.blown === null || uni.uT.value - state.blown < blast.watches) return;
    state.blown = null;
    me.lift = 0;
    laid();
    state.fling = thrown(0, 0);
    happen("blown");
  };
  const dwells = () => (smash && !riding() && uni.uT.value - smash.t < health.smash.watches ? smash : null);
  const blows = (into: Into, v: number, craft?: { kind: number; coat: number }): void => {
    const own = craft?.kind ?? jet.now?.kind ?? 0,
      { long } = JETS[own],
      ahead = into === "wall" ? long * 0.8 : 0,
      floor = (state.eye ?? 0) + (into === "ground" ? rest() : 0);
    const z = (state.eye ?? 0) + me.lift,
      size = sizeOf(long),
      t = uni.uT.value,
      c = Math.cos(m.face),
      s = Math.sin(m.face),
      span = JETS[own].wing[1][1],
      hit =
        into === "wall"
          ? sooted(
              [0, 8, 16, 24, 32].flatMap((d) =>
                [-2, -1, 0, 1, 2].flatMap((w) =>
                  [1, -4, -9].flatMap((up) =>
                    wallsNear(nearby.walls, me.x + c * d - s * w * 8, me.y + s * d + c * w * 8, z + up),
                  ),
                ),
              ),
              [0, 0.5, -0.5, 1, -1].map((w) => ({ x: me.x - s * w * span, y: me.y + c * w * span, z, face: m.face })),
              size,
              state.eye ?? 0,
              (x, y) => (height(x, y) ?? floor) + roof(x, y),
              t,
            )
          : into === "ground"
            ? {
                x: me.x,
                y: me.y,
                z: floor,
                out: null,
                wide: blast.soot.wide * 1.6 * size,
                high: blast.soot.wide * 1.2 * size,
                t,
              }
            : null;
    const at = hit?.out
      ? { x: hit.x + hit.out[0] * OFF, y: hit.y + hit.out[1] * OFF }
      : { x: me.x + c * ahead, y: me.y + s * ahead };
    jets.bursts(
      {
        ...at,
        z: (state.eye ?? 0) + me.lift + (into === "wall" ? 2 : 1),
        floor,
        t: uni.uT.value,
        face: m.face,
        v,
        into,
      },
      craft,
    );
    if (hit) jet.soots = [...jet.soots, hit].slice(-8);
    rumble("wall", 1, 1, 1400);
    jets.sinks();
    world.set({ fly: "arms" });
    state.aloft = state.flying = false;
    state.blown = uni.uT.value;
    state.fall = m.vx = m.vy = m.lean = 0;
  };
  const wrecked = (hit: number, v: number, into: Into): void => {
    if (bursts(v, true) && !hallowed(me, HUSH)) {
      blows(into, Math.abs(v));
      return;
    }
    const wet = barred() && drowned(me.x, me.y),
      high = me.lift > ROOM + rest(),
      thing = jets.says();
    rumble("wall", 1, 1, 420);
    pains("crash", hurts(Math.max(CRASH, hit)));
    if (wet) jets.sinks();
    else jets.leaves(high ? () => false : dry, true);
    world.set({ fly: "arms" });
    state.aloft = state.flying = high;
    state.fall = 0;
    m.vx *= RECOIL;
    m.vy *= RECOIL;
    note({ symbol: "", says: wet ? `The ${thing} is in the river` : `The ${thing} is a wreck` }, SAYS);
  };
  const turns = (was: Run, helm: Helm, dt: number, base: number, may: boolean): ReturnType<typeof aerobatic> => {
    const floor = (state.eye ?? 0) + base,
      c = Math.cos(was.face),
      s = Math.sin(was.face),
      { clear, tops } = aerial.loop,
      most = crafts.fighter.air.ceiling + tops;
    const next = aerobatic(
      was,
      helm,
      state.ace,
      dt,
      (ahead, lift) => {
        const x = me.x + c * ahead,
          y = me.y + s * ahead,
          ground = height(x, y) ?? floor,
          over = floor + lift - ground;
        return over - Math.max(0, roof(x, y)) > clear && over < most && airy({ x, y }, over);
      },
      may,
    );
    state.ace = { ...state.ace, roll: 0, brake: false };
    if (next.began === "rights") {
      me.look = wrap(me.look + Math.PI);
      sight.flips();
    }
    if (next.began && next.began !== "rights")
      rumble("wind", next.began === "brake" ? 0.7 : 0.3, 0.6, next.began === "brake" ? 700 : 300);
    return next;
  };
  const jetted = (dt: number, wish: Wish, up: number): void => {
    const base = rest(),
      was = { ...jet.run, lift: me.lift - base },
      dead = (jet.now?.harm ?? 0) >= 1,
      asks: Helm = {
        ahead: dead ? (was.down ? Math.min(0, wish.ahead) : -1) : (state.ace.ahead ?? wish.ahead),
        side: wish.side,
        hurry: wish.hurry && (jet.now?.harm ?? 0) < LAME,
        up: dead ? Math.min(0, up) : up,
        tilt: dead ? Math.min(me.tilt, SAGS) : me.tilt,
        look: me.look,
      },
      shut = kept(me, { ...was, lift: me.lift }, asks),
      takes = shut ?? home(me, was, asks),
      { run, turned, touched } =
        was.craft === "fighter" ? turns(was, takes ?? asks, dt, base, !takes && !dead) : rolled(was, takes ?? asks, dt),
      spins = run.craft === "rotor",
      fast = Math.hypot(run.v, run.slip),
      ground = state.eye ?? 0;
    const nose = Math.sign(run.v) * (spins ? JETS[HELI].long + 1 : flyers.jet.nose),
      fore = [me.x + Math.cos(run.face) * nose, me.y + Math.sin(run.face) * nose] as const,
      wet = me.lift < 1 && barred() && drowned(...fore) && !drowned(me.x, me.y);
    const {
        x,
        y,
        run: now,
        met,
      } = taxied(
        jet.now?.kind ?? 0,
        me.x,
        me.y,
        was,
        run,
        dt,
        jets.blocks((a, b, high) => {
          const z = roof(a, b);
          return z > 0 && z + (height(a, b) ?? ground) > ground + base + high;
        }),
      ),
      waits = !met && coming(...fore),
      stops = met !== null || waits || wet;
    jet.run = wet ? { ...run, v: 0, slip: 0 } : now;
    jet.works = dead
      ? 0
      : Math.min(1, run.down ? 0.12 + Math.max(0, wish.ahead) * 0.88 : 0.45 + Math.max(0, wish.ahead) * 0.55);
    if (run.aero?.act === "brake" && run.aero.flaps > 0.5) jet.works = 0.1;
    if (!stops) {
      me.look = wrap(me.look + turned);
      me.x = x;
      me.y = y;
    }
    if (follows(run) || follows(was)) {
      me.look = wrap(me.look + wrap(run.face - me.look) * (1 - Math.exp(-5 * dt)));
      me.tilt = THREE.MathUtils.clamp(Math.asin(Math.sin(run.pitch)), -1.45, 1.45);
    } else if (takes) {
      me.look = wrap(me.look + wrap(run.face - me.look) * (1 - Math.exp(-3 * dt)));
      if (uni.uT.value - warned > AGAIN * 3)
        note({ symbol: "airplane", says: shut ? "Closed airspace" : "The map ends here" }, SAYS);
      warned = uni.uT.value;
    }
    me.lift = run.lift + base;
    state.aloft = state.flying = state.flew = true;
    state.soars = false;
    state.stage = null;
    state.hop = state.fall = state.shoots = 0;
    m.face = jet.run.face;
    m.lean = run.bank;
    const flat = stops ? 0 : run.v * Math.cos(run.pitch),
      aside = stops ? 0 : run.slip;
    m.vx = Math.cos(m.face) * flat - Math.sin(m.face) * aside;
    m.vy = Math.sin(m.face) * flat + Math.cos(m.face) * aside;
    if (met || wet) {
      const ends = met ? jets.touched(met, fast) : fast >= CRASH;
      if (ends) {
        settle(dt, null, null);
        wrecked(fast, fast, met ? "wall" : "water");
        return;
      }
      if (fast > KNOCKS) {
        rumble("wall", 0.8, 1, 220);
        pains("crash", fast * 0.4);
      }
    }
    settle(dt, null, null);
    if (touched === null) return;
    const river = barred() && drowned(me.x, me.y);
    if (breaks(touched, jet.run.craft) || (base > 0 && !spins) || river)
      wrecked(touched * 2, fast, river ? "water" : "ground");
    else rumble("landing", 0.5, 0.7, 260);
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
  const footingAt = (): FallFooting | null => {
    if (state.eye === null || photo.left || state.trip || jet.now || indoors() || offered.carried || floats())
      return null;
    const { x, y, lift } = me,
      z = state.eye + lift,
      pond = barred() ? wet(x, y) : null,
      roof = rest(),
      overWater = pond !== null && roof === 0 && drowned(x, y);
    if (overWater && z <= pond + ABOVE + 0.1) {
      const kind = land.waterKind(x, y);
      return kind ? { z: pond, on: kind } : null;
    }
    if (state.aloft || state.fall !== 0 || lift > roof + STEP.down) return { z, on: null, overWater };
    const ground = floor(null);
    if (z > ground + roof + STEP.down) return { z, on: null, overWater };
    const step = roof ? null : (spiralAt(x, y, z) ?? (past(x, y) ? null : stairAt(x, y)));
    return { z, on: roof ? "roof" : step !== null && step === ground ? "stairs" : "ground" };
  };
  const once = (dt: number, wish: Wish, up: number, most: number): void => {
    state.skated = null;
    const pace0 = jet.now ? jet.run.v : Math.hypot(m.vx, m.vy),
      airborne = jet.now ? !jet.run.down : spare && state.aloft;
    Object.assign(flight, {
      far: airborne && borrows(pace0, me.lift),
      swift: airborne && passing(pace0, me.lift, spare ? "handheld" : "strong"),
    });
    if (state.blown !== null) {
      watches();
      return;
    }
    if (jet.now && !photo.left) {
      jetted(dt, wish, up);
      return;
    }
    const room = indoors(),
      ride = riding(),
      articulated = ride === "articulated" ? taken.now : null,
      from = articulated ? { x: me.x, y: me.y, face: m.face } : null,
      going = Math.min(1, Math.hypot(wish.ahead, wish.side)),
      lift0 = me.lift;
    const floor0 = room || state.trip || photo.left ? 0 : rest(),
      perch = floor0 > 0 && !state.aloft && !state.fall && me.lift < floor0 + STEP.down;
    roofed = perch;
    strolled = strolls(strolled, Boolean(state.aloft || state.hop || state.fall > 0), !state.fall && me.lift <= 0);
    takes = perch
      ? ride
        ? STEP_UP
        : reaches(perch, strolled)
      : !ride && !state.aloft && state.fall < 0
        ? STEP.holds
        : NEAR;
    if (room || (up > 0 && state.squat.down && headroom() < crouch.stands)) up = 0;
    if (state.hop && up > 0) {
      me.lift += state.hop;
      state.hop = 0;
    }
    if (state.hop) {
      state.hop = Math.max(0, state.hop + state.leap * dt);
      state.leap -= PULL * dt;
    }
    if (!ride) m.jolt = 0;
    if (state.drop && (state.aloft || room || ride || state.trip || state.fling)) {
      state.drop = null;
      m.lean = 0;
    }
    if (room) {
      state.aloft = false;
      if (photo.left || state.trip) me.lift = 0;
      else if (!ride) falls(dt, 0);
    } else if (state.drop && !photo.left) drops(state.drop, dt, wish, up);
    else if (!ride) climbs(dt, up);
    state.flying =
      state.aloft &&
      !ride &&
      !room &&
      (state.flying || state.rises !== null || state.stage?.act === "off" || me.lift - rest() > LOW);
    if (ride || room || photo.left || state.trip || state.fling) {
      state.soars = false;
      state.stage = null;
    } else if (me.lift > rest() + 0.02) {
      state.soars = state.flying
        ? world.get().fly === "arms" && !balloon()
        : !balloon() && state.flew && (state.soars || (me.lift - rest() > LOW && state.fall < -FALLING));
      sank = (lift0 - me.lift) / dt;
    } else if (state.soars && !state.aloft) {
      state.soars = false;
      state.shoots = 0;
      state.stage = lands(sank);
    }
    if (state.flying) state.flew = true;
    else if (!state.stage && me.lift <= rest() + 0.02) state.flew = false;
    if (!state.hop && me.lift <= rest() + 0.02) state.jumped = false;
    pace = build(laced() ? GUARDS : strides(feet(rows.walk)), pace, wish.hurry && going > 0.5, dt);
    if (state.trip) {
      if (!state.trip.rush && !state.trip.firm && (going > 0.2 || (ride && (wish.go > 0.2 || wish.brake > 0.2))))
        state.trip = null;
    } else if (ride) wheels(dt, ride, wish, most);
    else if (state.fling) {
      const body = state.fling.thrown ? tumbling.his.now() : null;
      if (body) state.hop = state.leap = 0;
      if (!tumbles(state.fling, body ? body.falls : state.hop > 0 || me.lift > rest() + 0.1, dt)) {
        state.fling = null;
        tumbling.his.ends();
      } else if (body && !body.falls) getsUp(state.fling, body, dt);
      m.vx = body && dt ? (body.hips.x - me.x) / dt : (state.fling?.vx ?? 0);
      m.vy = body && dt ? (body.hips.y - me.y) / dt : (state.fling?.vy ?? 0);
    } else if (photo.left) walk(LENS, m, wish, photo.pace(wish.hurry), false, dt);
    else if (state.drop) state.stage = null;
    else if (state.flying && balloon()) walk(GLIDE, m, wish, able.floats.pace, false, dt);
    else if (state.flying) {
      const base = rest(),
        f = flyers[world.get().fly],
        { turned, climbed } = flown(
          f,
          m,
          wish,
          {
            lift: me.lift - base,
            tilt: me.tilt,
            pace: paceAt(me.lift, wish.hurry && !f.buoy, boost) * trained("flying", "pace"),
            wind: f.buoy && windAt(f.buoy, me.lift, uni.uT.value),
          },
          dt,
        );
      me.look += turned;
      me.lift = THREE.MathUtils.clamp(me.lift + climbed, base, HIGH);
    } else {
      const swims =
          ride === null && !room && !state.flying && !state.aloft && barred() && me.lift <= 0 && drowned(me.x, me.y),
        high = !room && !perch && state.aloft && me.lift > 0.5,
        airs = !state.aloft && state.fall !== 0,
        top = airs
          ? Math.max(pace, Math.hypot(m.vx, m.vy))
          : high
            ? paceAt(me.lift, wish.hurry, boost) * trained("flying", "pace")
            : THREE.MathUtils.lerp(
                THREE.MathUtils.lerp(pace, crouch.pace, state.squat.much),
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
    }
    bolts(room, ride, wish);
    if (!state.trip && state.eye !== null && me.lift > lift0)
      me.lift = Math.min(me.lift, tall.under(me.x, me.y, state.eye + lift0) - state.eye);
    const fast: [number, number] = [m.vx, m.vy];
    const mx = m.vx * dt,
      my = m.vy * dt;
    if (!state.trip) {
      const climb = takes === NEAR ? 0 : takes,
        bars = (vx: number, vy: number): boolean => perch && !ride && steep(roof, me.x, me.y, vx, vy, me.lift),
        nose = state.flying ? flyers[world.get().fly].nose / Math.max(1e-6, Math.hypot(mx, my)) : 0;
      if (free(me.x + mx + mx * nose, me.y, room, climb) && !bars(mx, 0)) me.x += mx;
      else {
        meetsWall();
        if (!struck(-Math.sign(mx), 0)) m.vx = 0;
      }
      if (free(me.x, me.y + my + my * nose, room, climb) && !bars(0, my)) me.y += my;
      else {
        meetsWall();
        if (!struck(0, -Math.sign(my))) m.vy = 0;
      }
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
          meets((at) => atCar(dx, dy, at, "articulated bus"));
          m.vx = m.vy = 0;
        }
      }
      if (
        state.hop &&
        !ride &&
        !photo.left &&
        (me.lift - rest() > STEP.down || (!room && roof(me.x, me.y) + SOLE > me.lift + takes))
      ) {
        me.lift += state.hop;
        state.fall = state.leap;
        state.hop = state.leap = 0;
      }
      if (!room && !ride && !photo.left && !state.aloft && !state.fall) {
        const base = rest();
        if (base > 0) me.lift = treads(me.lift, base, Math.hypot(m.vx, m.vy), dt) ?? me.lift;
      }
    }
    if (state.flying && flyers[world.get().fly].least && (m.vx !== fast[0] || m.vy !== fast[1]))
      me.lift = Math.min(HIGH, me.lift + CLEARS * dt);
    const lost = Math.hypot(fast[0] - m.vx, fast[1] - m.vy);
    if (state.squat.slide && Math.hypot(m.vx, m.vy) < (slipping || slid(state.squat.slide)) * crouch.slide.stops)
      state.squat = { ...state.squat, slide: null };
    if (state.flying && world.get().fly === "plane" && bursts(lost, true) && !hallowed(me, HUSH)) {
      [m.vx, m.vy] = fast;
      blows("wall", Math.hypot(...fast), SMALL);
      return;
    }
    if (state.flying && crashes(lost)) [m.vx, m.vy] = fast.map((v) => -v * RECOIL);
    photo.limit();
    carried(dt, going);
    bump(dt, room);
    if (state.eye !== null && !photo.left && !state.trip?.rush && !offered.carried) mall()?.pass(state.eye + me.lift);
    if (!state.trip?.rush) settle(dt, indoors(), riding());
    floating(dt, up);
  };
  const { current: nearby, gather: gathered } = nearbyScene(
    {
      shared: () => [held(), inner(), ...raised()],
      deckCount: () => decks.count,
      past,
      rails: (old) => (old ? decks.old : decks.today),
      street: (x, y, z) => (down(x, y, z) ? [] : around(blocks, CELL, x, y)),
      details: (x, y) => [...cheeks(x, y), ...tall.near(x, y)],
      outer: () => mall()?.outer,
    },
    {
      posts,
      foots,
      rides: () => [...rides(), ...jets.solid()],
      people,
      mounted: () => riding() !== null,
    },
  );
  const lensed = (): void => {
    const on = world.get().camera === "photo";
    if (on === (photo.left !== null) || state.eye === null) return;
    if (on) {
      if (indoors()) {
        world.set({ camera: "eyes" });
        return;
      }
      sitting.rise();
      photo.begin(camera.position, state.eye, state.hop, () => {
        state.trip = null;
        state.hop = state.fall = 0;
      });
    } else photo.end();
    m.vx = m.vy = m.lean = m.down = m.jolt = m.drift = m.due = 0;
    state.wrote = me.look;
    view.jump();
  };
  const seated = (): void => {
    const { fly, style } = world.get();
    if (!jet.now && fly === "jet") {
      if (cheat.on && sky.asks === "up" && !photo.left && !indoors()) {
        sky.asks = null;
        me.lift = Math.max(me.lift, GIVEN);
        jets.given(me.look, me.lift);
      } else world.set({ fly: "arms" });
    }
    if (!jet.now || photo.left) return;
    if (fly === "jet") sky.asks = null;
    if (
      fly === "jet" &&
      !riding() &&
      !indoors() &&
      !state.trip &&
      !sitting.now &&
      !state.fling &&
      cityOf(style).engines
    )
      return;
    jets.drops(dry);
    state.aloft = state.flying = me.lift > ROOM;
  };
  const tells = (): void => {
    const up = jet.now ? !jet.run.down : state.flying;
    if (!up) {
      knows = false;
      return;
    }
    if (knows || photo.left || state.drop || me.lift < opens.high * 1.5 || !jumps(world.get().fly, past())) return;
    knows = true;
    note({ symbol: "figure.fall", says: "Jump out", action: "arms" }, SAYS);
  };
  const step = (dt: number): void => {
    lensed();
    seated();
    tells();
    if (sitting.now && (state.trip || state.fling)) sitting.clear();
    if (sitting.now && (sky.asks || riding())) sitting.rise();
    offered.carried = sitting.now?.seat.on !== undefined;
    if (sky.asks) asked();
    arriving.step(me.x, me.y, state.trip !== null);
    narrow =
      !photo.left && !state.trip?.rush && state.eye !== null && Boolean(mall()?.lane(me.x, me.y, state.eye + me.lift));
    footing.step(world.get().ride, dt, () => ({
      ice: onIce(me.x, me.y),
      dry: waits(["dry"], uni.uSeason.value.x) === null,
      deck: deckAt(me.x, me.y) !== null,
      paved: () => paved(me.x, me.y),
    }));
    const room = indoors(),
      ride = riding(),
      driven = input.read(still || hold.down);
    const controls = steer(driven, Boolean(ride && own(ride).whip), dt, () => {
        const pad = input.device() === "pad",
          steers =
            jet.now && !photo.left
              ? jet.run.craft === "rotor"
                ? "rotor"
                : "plane"
              : ride
                ? "ride"
                : state.flying && !state.drop && !photo.left && !flyers[world.get().fly].buoy
                  ? "air"
                  : "feet",
          means = ride || jet.now || sitting.now?.seat.on ? "drives" : "flies";
        return { pad, steers, means, lift: me.lift };
      }),
      { pad, side, pushed, lookX, lookY, heldTrigger, ahead, up, hurry } = controls,
      helpless =
        state.fling !== null ||
        small.sat !== null ||
        small.led !== null ||
        bound ||
        tricks.holds() ||
        emotes.stands() ||
        dwells() !== null,
      going = Math.min(1, Math.hypot(ahead, side)),
      calm = photo.left ? photo.lookSpeed : (hold.now?.calm?.() ?? 1),
      x0 = me.x,
      y0 = me.y,
      z0 = (state.eye ?? 0) + me.lift;
    const [strays, nods] = hold.now && !steady() ? aims(glass.had(), uni.uT.value) : SURE,
      soon = 1 - Math.exp(-4 * dt),
      { hand } = crouched(),
      drags = (strays * hand - wavers.side) * soon,
      bobs = (nods * hand - wavers.up) * soon;
    if (state.spilt)
      state.spilt = state.fling
        ? slides(state.spilt, upAgain(state.fling), me, (x, y) => surface(x, y, (state.eye ?? 0) + me.lift + 1), dt)
        : null;
    if (state.taps !== null && !input.pushed("jump")) {
      if (ride && uni.uT.value - state.taps < TAP) bounds(TAPPED);
      state.taps = null;
    }
    const now = ride && !photo.left && !state.trip && !m.down ? stunt(ride) : null,
      { began, end } = now ? tricks.step(dt, now) : {},
      deaf =
        tricks.now() !== null ||
        (now !== null && now.hop && now.air) ||
        (mute && Math.hypot(...input.stick("look")) > 0.3),
      wheel = tricks.row()?.holds;
    if (!now) tricks.stops();
    if (began?.up && state.fall > 0)
      state.fall = Math.max(
        state.fall,
        Math.min(state.fall + SPRINGS, Math.sqrt(2 * G * Math.max(0, began.up - me.lift + rest()))),
      );
    mute = deaf;
    if (tricks.holds()) {
      const less = Math.exp(-stops * dt);
      m.vx *= less;
      m.vy *= less;
    }
    if (end?.how === "landed") stunts.landed(end.row, end.t);
    else if (end && ride) {
      spills(end.row, ride);
      stunts.missed();
    }
    wavers.side += drags;
    wavers.up += bobs;
    state.wrote += drags;
    me.look += drags - (deaf ? 0 : lookX) * 1.9 * dt * calm;
    me.tilt = THREE.MathUtils.clamp(me.tilt + bobs + (deaf ? 0 : lookY) * 1.3 * dt * calm, -1.45, 1.45);
    quiet = lookX || (ride && hold.now?.aims()) || Math.abs(wrap(me.look - state.wrote)) > 1e-4 ? 0 : quiet + dt;
    boost = hurry && going > 0.8 && me.lift > 6 ? boost + dt : 0;
    gathered(me, m, { room, eye: state.eye, roofed, hop: state.hop, bodyHeight: upright() }, dt);
    lowers(dt, hurry && going > 0.5);
    const drives = ride !== null && (own(ride).engine !== undefined || own(ride).motor === true);
    state.ace =
      jet.now && !photo.left && !helpless
        ? aces.hands({
            side,
            along: pushed,
            look: lookY,
            trigger: heldTrigger,
            tilt: me.tilt,
            lift: me.lift,
            t: uni.uT.value,
          })
        : RESTS;
    const wish = wished(
      controls,
      { helpless, drives, wheel },
      {
        hand: () => input.hold("jump"),
        side: (trick) =>
          trick || ride
            ? steered(glass.steers(side))
            : jet.now
              ? glass.steers(side)
              : me.lift > LOW || photo.left
                ? side
                : THREE.MathUtils.clamp(side + drifts(glass.had(), uni.uT.value) * going, -1, 1),
        look: () => me.look,
      },
    );
    if (ride && leaving.brake === ride) {
      const gas = wish.go > 0.2 || wish.ahead > 0.2;
      if (gas && !leaving.gas) leaving.brake = null;
      else {
        leaving.gas = gas;
        wish.go = 0;
        wish.brake = 1;
        wish.ahead = 0;
      }
    }
    const speed = Math.hypot(m.vx, m.vy),
      most = ride
        ? Math.min(
            hurry ? Infinity : crowdPace(own(ride), m, me.x, me.y, nearby.people),
            dogs.pulled(own(ride), wish, dt),
          )
        : Infinity,
      n = dt ? steps(dt, speed, me.lift > LOW ? 1 : 0.3) : 0;
    if (hold.down && young()) small.sat = Math.min(small.sat ?? 0, 1);
    if (small.sat !== null && (small.sat += dt) > SITS) small.sat = null;
    if (tiny() ? sneezed(dt) : powers.sneeze !== null) {
      if (!tiny()) unpowered();
      else if (!hallowed(me, able.quiet)) {
        powers.blows?.(me, m.face);
        if (me.lift <= rest() + 0.02 && !riding()) {
          m.vx -= Math.cos(m.face) * able.sneezes.back;
          m.vy -= Math.sin(m.face) * able.sneezes.back;
        }
      }
    }
    if (small.led) {
      m.face = small.led.face;
      m.vx = m.vy = 0;
    }
    state.touches = [];
    state.stage = later(state.stage, going > 0.2, dt);
    const drove = sitting.now?.seat.on;
    if (drove?.steer !== undefined) drove.steer = side;
    if (drove?.wish !== undefined) drove.wish = THREE.MathUtils.clamp(ahead + (pad ? up : 0), -1, 1);
    if (sitting.now)
      sitting.step(
        dt,
        drove?.wish === undefined && (going > seatingRows.rise || (up > 0.1 && !drove?.rings)),
        stopFalling,
      );
    else
      for (let k = 0; k < n; k += 1) {
        wish.look = me.look;
        const was = footingAt();
        once(dt / n, wish, helpless ? 0 : up, most);
        const now = footingAt();
        if (!was || !now || (up > 0.1 && state.aloft && !state.drop)) {
          state.descent = null;
          continue;
        }
        const { from, event } = fallFrom(state.descent, was, now);
        state.descent = from;
        if (event) happen("fell", event.kind, event.much);
      }
    offered.within = sitting.now !== null && sitting.now.seat.on !== undefined && sitting.now.way.foot === 1;
    offered.boards = sitting.now !== null && sitting.now.seat.on !== undefined && !sitting.now.up && !offered.within;
    if (!n && !sitting.now) settle(1, room, ride);
    const { held, felt } = bumped(against, state.touches, me, performance.now() / 1000);
    against = held;
    const { ride: rides } = world.get(),
      under = rides === "walk" ? null : rides,
      model = under && own(under).engine && (taken.now?.ride === under ? taken.now.model : own(under).model);
    wears(under);
    hold.mount = ride ? { ride, face: m.face, speed: Math.hypot(m.vx, m.vy) } : null;
    if (felt && model) batter(model, m.face, felt);
    if (felt?.what) {
      const what = felt.what,
        onWheels = WHAT.bumped.kinds.find((kind) => kind === what);
      if (onWheels) happen("bumped", onWheels, felt.into);
    }
    if (ride && felt && felt.into > health.smash.from)
      smash = {
        t: uni.uT.value,
        x: x0,
        y: y0,
        z: (state.eye ?? 0) + brow() + me.lift + own(ride).hover,
        tilt: me.tilt,
        shot: shotOf(ride),
      };
    if (felt) {
      rumble(felt.cause, felt.into / 12, felt.into / 6, 110);
      if (felt.into > KNOCKS) pains("crash", felt.into);
    }
    if (dt) {
      const k = 1 - Math.exp(-6.3 * dt),
        own = sitting.now?.seat.on && sitting.now.way.foot === 1 ? 0 : 1 / dt;
      state.vx += ((me.x - x0) * own - state.vx) * k;
      state.vy += ((me.y - y0) * own - state.vy) * k;
      rise += (((state.eye ?? 0) + me.lift - z0) / dt - rise) * k;
    }
    state.wrote = me.look;
    photo.step(dt);
    const top = sitting.now
        ? THREE.MathUtils.lerp(sitting.now.low + brow(), sitting.now.seat.z + SEATED, sunk(sitting.now))
        : (state.eye ?? 0) +
          brow() * (1 - 0.55 * satAt(small.sat)) +
          me.lift +
          state.hop -
          photo.low +
          (ride ? own(ride).hover : laced() ? rows.skates.hover : 0),
      up3 =
        !ride &&
        (state.aloft || state.flew || state.trip !== null) &&
        me.lift > LOW &&
        Math.abs(me.lift - rest()) > 0.5,
      { camera: chosen } = world.get(),
      rush = state.trip?.rush,
      wide = rush ? run.full(rush) : 0,
      wreckage = dwells(),
      fallen = state.fling?.lies === Infinity && !wreckage,
      shot: Shot =
        overrideShot(Boolean(photo.left), state.blown !== null, wreckage?.shot ?? null, fallen) ??
        (rush || hold.down || (sitting.now?.seat.on && sitting.now.way.foot === 1)
          ? seatedShot(chosen === "shoulder", (sitting.now?.seat.on?.camera ?? null) as Shot | null)
          : travelShot(
              chosen === "shoulder",
              Boolean(room || mall()?.close(me.x, me.y)),
              state.flying || up3,
              ride ? shotOf(ride) : null,
              Boolean(state.fling?.thrown),
            )),
      body = state.fling?.thrown ? tumbling.his.now() : null,
      inside = body && shot === "eyes" && !fallen ? body.eyes : null,
      home = upAgain(state.fling),
      seen = inside
        ? THREE.MathUtils.lerp(Math.max(inside.z, body!.z + HEADS.low), top, home ** 4)
        : body
          ? THREE.MathUtils.lerp(body.z + body.chest + OVER, top, home)
          : null;
    {
      const k = 1 - Math.exp(-HEADS.soon * dt),
        much = inside && !steady() ? 1 - home : 0;
      heads.nods += ((inside?.nod ?? 0) * HEADS.nods * much - heads.nods) * k;
      heads.leans += ((inside?.leans ?? 0) * HEADS.leans * much - heads.leans) * k;
    }
    const inAir = flightRow(world.get().fly, state.blown !== null, state.drop, jet.now?.kind ?? null),
      quick = jet.now && jet.run.craft === "fighter" ? Math.abs(jet.run.v) : Math.hypot(m.vx, m.vy);
    flightCamera = flightSeat(flightCamera, inAir, quick, rise, dt);
    sky.other = state.drop !== null || jet.now !== null || state.blown !== null;
    sky.up =
      state.flying ||
      up3 ||
      state.soars ||
      state.stage?.act === "lands" ||
      (state.stage !== null && state.rises !== null);
    const round =
        sitting.now || fallen || body || view.swung()
          ? [0, 1, 2, 3].map((k) => me.look + (k * Math.PI) / 2)
          : [me.look],
      reaches =
        shot === "eyes" || shot === "photo"
          ? near
          : [
              wallsNear(nearby.walls, me.x, me.y, top),
              ...round.map((a) => wallsNear(nearby.walls, me.x - Math.cos(a) * 4, me.y - Math.sin(a) * 4, top)),
            ].flat();
    const lies = flat(state.fling);
    const cab =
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
            : [0, brow()],
      sees = sight.step(dt, jet.now && shot !== "photo" ? jet.run : null, {
        tilt: me.tilt + heads.nods,
        fore,
        high,
        eyes: shot === "eyes",
        calm: steady(),
      }),
      sat = jet.now ? sees.up - brow() : high - brow(),
      before = jet.now ? sees.ahead : fore,
      beside = jet.now ? sees.right : 0;
    const { up: bob, left: aside } = shot === "eyes" && !ride && !rush && !sitting.now && !steady() ? eyes.sway : LEVEL,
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
    const beats = uni.uT.value,
      shock = steady()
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
          ) * blast.quake.much,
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
        far: behind.far,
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
  const rams = (keeps: number, into: number, side: number): void => {
    const under = riding(),
      model = under && own(under).engine && (taken.now?.ride === under ? taken.now.model : own(under).model);
    m.vx *= keeps;
    m.vy *= keeps;
    if (into <= 0) return;
    m.jolt = Math.max(m.jolt, Math.min(0.9, into / 12));
    if (model) batter(model, m.face, { cause: "post", into, along: 0, side });
    rumble("post", into / 12, into / 6, 130);
    if (into > KNOCKS) pains("crash", into);
  };
  const twist: Twist = { spin: 0 };
  const pushed = (vx: number, vy: number, spin: number): void => {
    if (!riding()) return;
    const much = Math.hypot(vx, vy);
    shoved(m, twist, { vx, vy, spin });
    m.jolt = Math.max(m.jolt, Math.min(0.45, much / 14));
    rumble("post", Math.min(1, 0.2 + much / 6), Math.min(1, much / 5), 120);
  };
  const throws = (sx: number, sy: number, up: number, lies?: number, shaped = false, trips = false): boolean => {
    if (young()) {
      if (photo.left || riding()) return false;
      small.sat ??= 0;
      state.trip = null;
      state.hop = state.leap = 0;
      m.vx = m.vy = 0;
      return true;
    }
    const again = lies !== undefined && state.fling?.up === true;
    if (lies !== undefined && state.fling && !again) {
      state.fling.lies = lies;
      return true;
    }
    if (photo.left || (state.fling && !again) || riding() || (lies === undefined && me.lift > LOW)) return false;
    sitting.rise();
    state.trip = null;
    state.fling = {
      ...thrown(sx, sy, lies),
      ...(!indoors() && {
        thrown: {
          speed: trips ? scene(sx, sy) : scene(m.vx, m.vy),
          ...(shaped
            ? {}
            : { blow: { way: trips ? scene(sx * TRIPS, sy * TRIPS, up) : scene(sx, sy, up * 0.5), high: 1 } }),
        },
      }),
    };
    if (!again) tumbling.his.ends();
    state.aloft = state.flying = false;
    m.vx = sx;
    m.vy = sy;
    state.hop = Math.max(state.hop, 0.01);
    state.leap = up;
    rumble("tip", 1, 1, 380);
    return true;
  };
  const leaps = (): Air | null => {
    if (
      photo.left ||
      state.trip ||
      sitting.now ||
      state.fling ||
      state.flying ||
      state.flew ||
      state.aloft ||
      riding() ||
      (state.stage && state.stage.act !== "lands") ||
      state.drop
    )
      return null;
    const over = me.lift - rest(),
      falls = over > 0.02;
    return state.hop || falls
      ? {
          up: (state.hop ? state.leap : 0) + (falls ? state.fall : 0),
          over: state.hop + Math.max(0, over),
          jumped: state.jumped,
        }
      : null;
  };
  const pose = () => ({
    trips: state.trip !== null,
    sat: satAt(small.sat),
    led: small.led,
    power: {
      floats: !photo.left && state.aloft && balloon(),
      holds: powers.holds,
      ...sneezing(powers.sneeze),
    },
    squat: photo.left ? UPRIGHT : state.squat,
    air: leaps(),
    flat: flat(state.fling),
    flung: state.fling?.thrown ?? null,
    gets: upAgain(state.fling),
    way: state.fling?.way ?? 0,
    x: photo.left?.x ?? me.x,
    y: photo.left?.y ?? me.y,
    z: photo.left ? photo.left.eye + photo.left.lift : (state.eye ?? 0) + me.lift + state.hop,
    face: photo.left?.face ?? m.face,
    lean: m.lean,
    down: m.down,
    jolt: m.jolt,
    drift: m.drift,
    grinds: Math.max(0, ...state.touches.map((c) => c.along)),
    beat: m.beat,
    stop: m.stop,
    on: footing.now,
    bend: m.bend,
    joint: taken.now?.joint,
    line: dogs.line,
    under: (x: number, y: number) => surface(x, y, (state.eye ?? 0) + me.lift + 1),
    ride: photo.left ? null : riding(),
    trick: photo.left ? null : tricks.now(),
    lost: photo.left ? null : state.spilt,
    laced: laced(),
    speed: photo.left ? 0 : Math.hypot(state.vx, state.vy),
    goes: photo.left ? { x: 0, y: 0 } : { x: state.vx, y: state.vy },
    ahead: m.vx * Math.cos(m.face) + m.vy * Math.sin(m.face),
    high: !photo.left && me.lift - rest() > LOW,
    stands: !photo.left && !state.flying && !state.aloft && me.lift - rest() < STEP.down,
    rise: photo.left ? 0 : rise,
    drop: photo.left ? null : state.drop,
    fly: (!photo.left && balloon() && !state.drop
      ? null
      : state.drop && !photo.left
        ? "arms"
        : state.flying
          ? world.get().fly
          : ((sky.up && (state.flew || state.aloft || state.trip)) ||
                (state.stage && (state.flew || state.stage.act !== "lands"))) &&
              !photo.left
            ? "arms"
            : null) as Fly | null,
    stage: photo.left ? null : state.stage,
    sits:
      sitting.now && !photo.left && (!sitting.now.seat.on || sunk(sitting.now) > 0)
        ? {
            down: sunk(sitting.now),
            low: sitting.now.low,
            z: THREE.MathUtils.lerp(sitting.now.low, sitting.now.seat.z, sunk(sitting.now)),
            high: sitting.now.seat.high ?? sitting.now.seat.z - sitting.now.low,
          }
        : null,
    falls: sky.up && !state.flying && !state.stage && !state.trip && !photo.left && !state.drop,
    far: photo.left ? Math.hypot(me.x - photo.left.x, me.y - photo.left.y) : view.away(),
    eyes: photo.left ? null : camera.position,
    known: state.eye !== null && state.blown === null,
  });
  return {
    walls: () => nearby.walls,
    sit,
    getsOff: sitting.getsOff,
    seated: () => sitting.now !== null,
    aboard: () => (sitting.now && !sitting.now.up ? (sitting.now.seat.on ?? null) : null),
    stands: () => sitting.now?.seat.on?.stands === true,
    onIce: () => me.lift < 1 && !photo.left && onIce(me.x, me.y),
    enter,
    leave,
    put: arriving.put,
    drowned,
    turn: (face: number) => {
      m.face = me.look = state.wrote = face;
      m.vx = m.vy = 0;
    },
    throws,
    thrownOut: (vx: number, vy: number, speed: number): boolean => {
      if (!throws(vx, vy, 0.8)) return false;
      if (speed > HARSH && !drowned(me.x, me.y)) pains("landing", speed);
      return true;
    },
    pushed,
    rams,
    binds: (on: boolean) => {
      bound = on;
      sitting.clear();
      arriving.clear();
      state.trip = null;
    },
    rises: () => {
      if (state.fling) stands(state.fling);
    },
    go,
    visit,
    closer,
    jump,
    crouches,
    bail,
    step,
    indoors,
    pose,
    zoom: photo.adjust,
    trip: () => state.trip,
    rush: () => {
      const r = state.trip?.rush;
      return r
        ? { much: run.full(r), aside: wrap(r.way - me.look), speed: r.speed, ready: r.ready, way: r.ride }
        : null;
    },
    gusts: () =>
      Math.max(
        steady() || photo.left ? 0 : softens(glass.had()),
        state.flying
          ? 0.32 * flyers[world.get().fly].feels * THREE.MathUtils.smoothstep(Math.hypot(m.vx, m.vy), 55, 110)
          : 0,
      ),
    streets: run.known,
    eye: () => state.eye,
    train: () => {
      const on = photo.left ? null : riding(),
        { team } = on ? own(on) : {};
      return dogs.train(team);
    },
    stand: (z: number | null) => {
      state.eye = z;
      state.planted = z === null ? [me.x, me.y] : null;
    },
    speed: () => (jet.now && !jet.run.down && jet.run.craft !== "rotor" ? Math.abs(jet.run.v) : Math.hypot(m.vx, m.vy)),
    drift: (): [number, number] => [state.vx, state.vy],
  };
};
