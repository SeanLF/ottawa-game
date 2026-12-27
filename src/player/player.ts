import { cityOf } from "../cities/city";
import { strides, tiny, years, young } from "../you/who";
import { floated, powers, rules as able, sneezed, sneezing, still as unpowered, through } from "./powers.ts";
import { satAt, SITS, small } from "./small.ts";
import { passes } from "./room.ts";
import * as THREE from "three";
import type { Block } from "../city/block";
import type { Terrain } from "../city/terrain";
import { CELL, me, still, uni } from "../core/core";
import { input } from "../core/controls";
import type { Hit } from "../page/cursor";
import { type Deck, deckAt, younger } from "../bridge/decks";
import { spiralAt, tight } from "../stairs/spirals";
import { narrows } from "../water/gates";
import type { Inside } from "../inside";
import { beside } from "../bridge/landing";
import { brush } from "./brush";
import { around, type Box, clearOf, type Edges, offBoxes, offPosts, type Post, wallsNear } from "../core/room";
import { cheat } from "../core/cheat";
import { hush, note, see } from "../chrome/view";
import { past } from "../core/past";
import { world } from "../core/world";
import { atCar, atPost, atWall, bumped, type Contact, type Held } from "./contact.ts";
import { batter, taken, wears, worn } from "./taken.ts";
import { shoved, turned as spun, type Twist } from "./shoved.ts";
import { happen, WHAT } from "../core/happens.ts";
import {
  crouch,
  crouched,
  dip,
  type Facts as Afoot,
  lying,
  next as lowered,
  rises as gotUp,
  settles,
  slid,
  slopes,
  tapped,
  UPRIGHT,
} from "./crouch.ts";
import { eyes, knees } from "./eyes.ts";
import { rumble } from "./feel";
import { aims, drifts, leans, softens } from "../drink/rules.ts";
import { glass } from "../drink/state.ts";
import { hold } from "./hold";
import { type Air, PULL } from "./leaps.ts";
import { knocked } from "../rides/knock.ts";
import { allowed, along, around as fold, closed, longOf, room as roomAhead, pairs } from "../rides/gangline.ts";
import { thronged } from "../events/mass/areas.ts";
import { type Footing, footingOn, iced, waits } from "../rides/needs.ts";
import { cheeks, climbing } from "../steps";
import { feet, ridden, trained } from "../skills";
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
  walk,
  type Vehicle,
  type Wheels,
  type Wish,
  wrap,
} from "./move.ts";
import { raised } from "../bridge/raised";
import { chute } from "../icecross/chute.ts";
import { HEAD, tall } from "../core/solids";
import { inner, lidAt } from "../through";
import { meant } from "../controls/latch.ts";
import { geared, type Steers } from "./gear.ts";
import { down, held, roofAt } from "../under";
import { endsOf, railsOf } from "./rails.ts";
import { met as onHis, over } from "./storey.ts";
import { carries, NEAR, SOLE, steep, STEP, treads, underfoot } from "./treads.ts";
import { dash, type Rush, wake } from "./dash";
import { type Drop, dropped, jumps, next as fallen, opened, opens, packed, softly, spot, warns } from "../fly/chute.ts";
import { type Buoy, warmed, windAt } from "../fly/buoy.ts";
import { CRASH, type Fly, flown, flyers, glides, hurts, paceAt } from "../fly/flight.ts";
import { sky } from "../fly/sky.ts";
import { HELI, KINDS as JETS } from "../planes/hull.ts";
import { jet, jets } from "../planes/jet";
import { breaks, crafts, type Helm, next as rolled, type Run } from "../planes/run.ts";
import { flight, passing, borrows } from "../draw/reach.ts";
import { spare } from "../detail/settings";
import { bursts, type Into, quakes, row as blast, sizeOf, sooted } from "../planes/blast.ts";
import { hallowed } from "../planes/alone.ts";
import { back as home, open as airy, turned as kept } from "../planes/closed.ts";
import { aerobatic, over as follows, stunts as aerial } from "../planes/stunts.ts";
import { aces, NONE as RESTS, type Hands } from "./aces";
import { gaze } from "./gaze.ts";
import { taxied } from "../planes/taxi.ts";
import { CROUCH, dips, FADES, kneels, lands, later, PUSH, type Stage, TAPS } from "../fly/stage.ts";
import { tumbling } from "../physics/city.ts";
import type { Lying } from "../physics/himself.ts";
import { scene } from "../physics/fallen.ts";
import { deeds as stunts } from "../tricks/deeds.ts";
import { tricks } from "../tricks/index.ts";
import { type Far, zooms } from "./far.ts";
import { type Lost, lost as loses, slides } from "../tricks/lost.ts";
import { type Now, stops, thrownBy, type Trick } from "../tricks/rules.ts";
import { flat, gets as upAgain, rises as stands, since as rising, thrown, type Tumble, tumbles } from "./tumble.ts";
import { type Aboard, offered, type Seat } from "../seats/places.ts";
import { emotes, onHill } from "../emotes";
import { idle, whipped } from "../rides/whip.ts";
import { landing as landingBy, alights, leaves, onWay, WALKS, type Way } from "../seats/rest.ts";
import type { Fade } from "./fade";
import { flanks } from "./reach";
import { follows as jointFollows, rearOf as jointRear } from "../transit/joint";
import { hullOf, ON_FOOT } from "./hull";
import { eased, limps } from "./flat.ts";
import { glide as slipped, heads as veers, icy, SEATED as SAT_BY, slips } from "./glide.ts";
import { lost, weightOf } from "../traffic/weight.ts";
import { made } from "../taking/makes";
import { health } from "../taking/health.ts";
import { lens, rig, type Shot } from "./rig";
import shots from "./shots.json" with { type: "json" };
import { sinks, settling, shore } from "./shore.ts";

type Gate = NonNullable<ReturnType<Inside["porch"]>>;
interface Trip {
  x0: number;
  y0: number;
  l0: number;
  x: number;
  y: number;
  l1: number;
  t: number;
  long: number;
  arc: number;
  look0: number;
  tilt0: number;
  face: number | null;
  then: (() => void) | null /** Through a wall: his own steps do not end it. */;
  firm?: true;
  z0?: number;
  z1?: number;
  rush?: Rush;
}
/** He sits, or is on his way down or up between where he stood and the seat; `t` runs from 0 to 1 and back. */
interface Rest {
  seat: Seat;
  x: number;
  y: number /** The ground where he stood or will stand, and the floor under his feet now. */;
  ground: number;
  low: number;
  t: number;
  long: number;
  up: boolean;
  turned: number;
  way: Way /** He has let go of the stick since he got on a car. */;
  free: boolean;
}
interface More {
  lift?: number;
  face?: number;
  tilt?: number;
  seen?: boolean;
  then?: () => void;
}
interface Ways {
  blocks: Map<string, Block>;
  land: Terrain /** The height at which a thing at a place stands, of which nobody knows more. */;
  foots: (x: number, y: number) => number | null;
  camera: THREE.PerspectiveCamera /** The house at a place, or the nearest one to it. */;
  mall: (x?: number, y?: number) => Inside | null;
  rides: () => Iterable<Box> /** What one of them is. */;
  named: (
    box: Box,
  ) => string /** He pushes against one of them, this far. It goes its part of the way, and the answer is his, 0 to 1. */;
  yields: (
    box: Box,
    dx: number,
    dy: number,
  ) => number /** His car crashes into something at this spot, `n` being the way from it to him: what the blow does to him. Null when they only lean on each other. */;
  clashes?: (
    box: Box,
    him: { vx: number; vy: number; face: number; spin: number },
    at: { x: number; y: number },
    n: { x: number; y: number },
  ) => { vx: number; vy: number; spin: number } | null;
  decks: readonly Deck[];
  people: () => Iterable<{ x: number; y: number; z?: number }>;
  walks: Promise<number[][]>;
  far: (x: number, y: number) => number | null;
  ready: (x: number, y: number) => boolean;
  fade: Fade;
  ice: (x: number, y: number) => number | null;
  paved: (x: number, y: number) => Footing | null | undefined;
}
interface Left {
  x: number;
  y: number;
  eye: number;
  lift: number;
  face: number;
  look: number;
  tilt: number;
}
const calm = matchMedia("(prefers-reduced-motion: reduce)"),
  steady = (): boolean => calm.matches,
  LEVEL = { up: 0, left: 0 },
  SURE: readonly [number, number] = [0, 0];
/** A trigger pulled this far is full throttle, without the run button. */
const GIVEN = 90,
  SAYS = 4200,
  /** Without an engine the nose goes down at least so far. */ SAGS = -0.2,
  /** So fast his eyes come round to the way his body looks when he gets up, and so much of the way his head hangs they show. */ COMES =
    { soon: 3, most: 1.8, after: 0.4 },
  HEADS = {
    nods: 0.8,
    leans: 0.4,
    soon: 9,
    /** Lower than this the picture would cut through the ground. */ low: 0.24,
  },
  /** On a motorcycle a press shorter than this is a hop, this high, and a longer one the hand brake. */ TAP = 0.25,
  TAPPED = 0.3,
  /** So much of his speed turns him over when he falls off by himself. */ TRIPS = 0.18,
  /** So much faster he may still go up for a trick, in m/s. */ SPRINGS = 1.5,
  /** So far over his chest is what the view follows when he is thrown. */ OVER = 0.3,
  /** So near the Hill or the War Memorial nothing blows up. */ HUSH = 250,
  /** So far before the wall it burns. */ OFF = 2,
  /** Closer than this the camera is in the cockpit. */ CABIN = 1.5,
  NOSE = 0.35,
  STEP_DOGS = 0.4,
  STEP_UP = 0.35,
  FOLD = 14,
  HARD = 2,
  BRANCHES = 7,
  BESIDE = 45,
  SIGHT = 260,
  SAME = 80,
  STAYS = 2,
  LOFTY = 14,
  JUST = 12,
  LEAP = Math.sqrt(2 * PULL * 1.2),
  EYES = 1.7,
  HIGH = 260,
  STUCK = 0.6,
  ROOM = 0.3,
  STROLL = 3.4,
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
  DOWN = 0.75,
  BOARDS = 1.5,
  JOGS = 2.6,
  WAITS = 0.66,
  STEPS_UP = 0.75,
  TURNS = 9,
  SEATED = 0.78,
  GETS = 0.35,
  GLIDE = { ...rows.walk, gain: 3, ease: 4 },
  AIRS = { ...rows.walk, gain: 1.5, ease: 0.2 },
  SKY = { back: 5.5, up: 0.8, feels: 0.9 },
  HANGS = { back: 13, up: 3, feels: 0.2 },
  /** The red of the small plane from the wheel, see coats.ts. */ RED = 0.2,
  /** How fast he pushes off, and how far under the wing he starts. */ PUSHED = 6,
  BELOW = 2,
  /** With so much damage the afterburner is gone. */ LAME = 0.3,
  LENS = { ...rows.walk, gain: 2.2, ease: 3 };
/** How high his eyes are at his age. */
const brow = (): number => EYES * years().size;
/** The small red plane from the wheel, which stands on no apron. */
const SMALL = { kind: 2, coat: RED };
export type Player = ReturnType<typeof player>;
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
  const { at, coming, height, wet, low: beneath, solid, roof, above, posts, clearSpot } = land;
  const m: Motion = parked(me.look),
    view = rig(camera),
    near: number[] = [],
    sides: Edges = {};
  const springs = knees();
  /** A long fall, how deep it was, and when he was told the key. */
  let drop: Drop | null = null,
    fell = 0,
    told = -Infinity,
    /** He has been told in this flight that he can jump. */ knows = false;
  let behind: Far = { far: 1, owed: 0, eyes: false };
  let trip: Trip | null = null,
    eye: number | null = null,
    boost = 0,
    pace = rows.walk.cruise,
    vx = 0,
    vy = 0,
    hop = 0,
    leap = 0,
    within = 0,
    afloat = 0,
    fall = 0,
    wrote = me.look,
    quiet = 0,
    counted = 0,
    low = 0,
    zoom = 50,
    wanted = 50,
    left: Left | null = null,
    planted: [number, number] | null = [me.x, me.y];
  let trigger: "drives" | "flies" | null = null;
  let walls: (Edges | undefined)[] = [],
    stems: Post[] = [],
    boxes: Box[] = [],
    folk: { x: number; y: number; z?: number }[] = [];
  let touches: Contact[] = [],
    against: Held[] = [];
  /** He holds himself up in the air. Else what is over the ground falls. */
  let aloft = me.lift > 0;
  /** High enough for what he flies on, and on it until he lands. */
  /** How far his hand has wandered off where he aims, after some drinks. */
  const wavers = { side: 0, up: 0 };
  const heads = { nods: 0, leans: 0 };
  let flying = false,
    rises: number | null = null,
    rise = 0,
    /** Up or down under the balloon, in m/s. */ heat = 0,
    crashed = -Infinity,
    fling: Tumble | null = null,
    bound = false,
    /** What he fell off with a trick, until he is on his feet again. */ spilt: Lost | null = null,
    /** The stick that chose a trick turns nothing until he lets go of it. */ mute = false,
    /** Since when the hop button is down on something with a motor, where it is the hand brake. */ taps:
      | number
      | null = null,
    /** Since when he watches his plane burn. */ blown: number | null = null,
    /** Where his ride met something so hard that he is thrown off it: the view stays there for a moment. */ smash: {
      t: number;
      x: number;
      y: number;
      z: number;
      tilt: number;
      shot: Shot;
    } | null = null,
    /** When he was last told that he may not fly there. */ warned = -Infinity;
  /** On his own arms he crouches before he goes up, and comes down on one knee. */
  let stage: Stage | null = null,
    shoots = 0,
    soars = false,
    /** So high a step carries him now. */ takes = NEAR,
    /** He walks on a roof. There the roofs say where he can go: the walls below end at the eaves, and the map draws them up to the ridge. */ roofed = false,
    sank = 0,
    surge = 0,
    paced = 0;
  /** He left the ground with his own legs, and not to fly. */
  let jumped = false,
    flew = false,
    /** How high he is over the ice of a track that carries him. */ skated: number | null = null;
  let ace: Hands = RESTS;
  const sight = gaze();
  let rests: Rest | null = null,
    whip = idle,
    squat = UPRIGHT,
    slipping = 0;
  /** From how far one looks at a ride from behind: a long one that he took from the street needs more than others that drive like it. */
  const shotOf = (ride: Vehicle): Shot => {
    const on = taken.now;
    return ((on?.ride === ride ? (shots.of as Partial<Record<string, string>>)[on.model] : undefined) ??
      own(ride).shot) as Shot;
  };
  const seat = { back: 4.8, up: 0.5, wide: shots.fly.wide };
  let narrow = false,
    footing: Footing | null = null,
    turned = 0,
    line = 1;
  const indoors = () => (me.indoors === null || me.indoors === undefined ? null : mall());
  const own = (ride: Vehicle): Wheels => {
    const on = taken.now?.ride === ride ? taken.now : null,
      row = rowOn(ride, footing, on?.model);
    const now = ridden(ride, on ? made(row, on.model, on.paint) : row);
    const pulls = ride === lost.ride ? eased(now, 1 + lost.kilos / weightOf(ride)) : now;
    return worn.flat ? limps(pulls) : pulls;
  };
  /** The ride he is on now: none indoors, and none where the ground, the season or the time does not have it. Then he goes on foot until it does. */
  const riding = (): Vehicle | null => {
    const { ride } = world.get();
    return ride === "walk" ||
      left ||
      spilt ||
      narrow ||
      indoors() ||
      (me.lift < 3 && thronged(me.x, me.y)) ||
      (rows[ride].later && past() && !cheat.on) ||
      (rows[ride].needs &&
        (waits(rows[ride].needs, uni.uSeason.value.x) !== null || (rows[ride].ground && footing === null)))
      ? null
      : ride;
  };
  const run = dash(walks, {
      height,
      far,
      deck: deckAt,
      solid,
      known: (x, y) => at(x, y) !== undefined,
      above,
      ready,
      clearSpot,
    }),
    touched = wake();
  let cuts = 0,
    landing: { x: number; y: number; more: More } | null = null;
  const place = (x: number, y: number, { face, tilt, lift }: More): void => {
    jets.drops(dry);
    trip = landing = rests = null;
    me.indoors = null;
    const deck = deckAt(x, y),
      ground = run.ground(x, y);
    eye = deck ?? ground;
    planted = [x, y];
    Object.assign(me, { x, y, lift: lift ?? 0, look: face ?? me.look, tilt: tilt ?? 0.02 });
    Object.assign(m, parked(me.look));
    hop = fall = vx = vy = 0;
    drop = null;
    aloft = me.lift > 0;
    wrote = me.look;
    view.jump();
  };
  /** Out of the wall he was put into. False when there was nothing to do. */
  const freed = (x: number, y: number, { face }: More): boolean => {
    if (!solid(me.x, me.y) || deckAt(me.x, me.y) !== null) return false;
    const [a, b] = clearSpot(x, y);
    Object.assign(me, { x: a, y: b, look: face ?? Math.atan2(y - b, x - a) });
    m.face = wrote = me.look;
    planted = [a, b];
    view.jump();
    return true;
  };
  const cut = (x: number, y: number, more: More): void => {
    const mine = (cuts += 1);
    fade.to(
      () => {
        if (mine === cuts) place(x, y, { ...more, lift: 0 });
      },
      () => mine !== cuts || (run.settled(x, y) && !freed(x, y, more)),
    );
  };
  /** Moves him at once, however far, for a jump behind the loading screen. He is moved out of a wall when the blocks there stand, however long that takes. */
  const put = (x: number, y: number, more: More = {}): void => {
    cuts += 1;
    place(x, y, more);
    landing = { x, y, more };
  };
  const landed = (): void => {
    if (!landing || trip) {
      landing = null;
      return;
    }
    const { x, y, more } = landing,
      stayed = Math.hypot(me.x - x, me.y - y) < STAYS;
    if (stayed && !run.settled(x, y)) return;
    landing = null;
    if (stayed && !more.lift) freed(x, y, more);
    more.then?.();
  };
  const ashore = (x: number, y: number, d: number): boolean => {
    for (let s = 6; s < d; s += 6) if (drowned(me.x + ((x - me.x) * s) / d, me.y + ((y - me.y) * s) / d)) return false;
    return true;
  };
  const go = (x: number, y: number, down = true, more: More = {}): void => {
    const d = Math.hypot(x - me.x, y - me.y),
      end = more.lift ?? (down ? 0 : me.lift),
      base = {
        x0: me.x,
        y0: me.y,
        l0: me.lift,
        x,
        y,
        l1: end,
        t: 0,
        arc: 0,
        look0: me.look,
        tilt0: me.tilt,
        face: more.face ?? null,
        then: more.then ?? null,
      };
    if (trip?.rush && Math.hypot(trip.x - x, trip.y - y) < SAME) {
      if (!trip.rush.street) {
        run.shift(trip.rush, trip.t, trip, { x, y }, more.face ?? null, more.tilt ?? null);
        trip.x = x;
        trip.y = y;
      }
      return;
    }
    if (fade.busy()) return;
    m.down = m.jolt = 0;
    const over = d < 900 ? above(me.x, me.y, x, y) : 90,
      street = end === 0 && me.lift < LOFTY && !left && !more.seen;
    if (street && (indoors() || (calm.matches && d > JUST))) {
      cut(x, y, more);
      return;
    }
    if (street && (d > SIGHT || (d > BESIDE && (over > 1 || !ashore(x, y, d))))) {
      const way = run.plan(me, { x, y }, eye);
      if (!way) {
        cut(x, y, more);
        return;
      }
      touched.start();
      trip = {
        ...base,
        long: way.lasts,
        rush: run.begin(way, { lift: me.lift, look: me.look, tilt: me.tilt }, more.face ?? null, more.tilt ?? null),
      };
      hop = fall = 0;
      return;
    }
    trip = {
      ...base,
      long: Math.min(2.6, 0.35 + Math.sqrt(d) * 0.075),
      arc: Math.max(0, over > 1 && !more.seen ? over + 5 - Math.min(me.lift, end) : 0),
    };
  };
  const rushed = (dt: number, going: number, rush: Rush): void => {
    if (!trip) return;
    const before = run.halt(rush, trip);
    if (before) Object.assign(trip, before);
    const now = run.move(
        rush,
        trip.t,
        trip,
        (x, y, z) => {
          const deck = deckAt(x, y),
            ground = height(x, y);
          return deck !== null && Math.abs(deck - z) < Math.abs((ground ?? Infinity) - z) ? deck : ground;
        },
        dt,
      ),
      stopped = touched.called(rush.since, going, input.down.size > 0);
    Object.assign(me, { x: now.x, y: now.y, lift: now.lift, look: now.look, tilt: now.tilt });
    eye = now.eye;
    trip.t = now.t;
    Object.assign(m, parked(now.face));
    vx = vy = 0;
    wrote = me.look;
    if (!stopped && now.t < 1) return;
    const { then } = trip;
    trip = null;
    m.face = me.look;
    if (!stopped) then?.();
  };
  const amble = (x: number, y: number, face: number, then: (() => void) | null = null): void => {
    trip = {
      x0: me.x,
      y0: me.y,
      l0: me.lift,
      x,
      y,
      l1: 0,
      t: 0,
      long: 0.3 + Math.hypot(x - me.x, y - me.y) / STROLL,
      arc: 0,
      look0: me.look,
      tilt0: me.tilt,
      face,
      then,
    };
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
      const [x, y] = clearOf(
        [room],
        h.x + (wall ? h.normal[0] * 1.5 : 0),
        h.y - (wall ? h.normal[2] * 1.5 : 0),
        h.z + (wall ? 0 : brow()),
        0.5,
      );
      trip = {
        x0: me.x,
        y0: me.y,
        l0: 0,
        x,
        y,
        l1: 0,
        t: 0,
        long: Math.min(2.4, 0.35 + Math.hypot(x - me.x, y - me.y) * 0.09),
        arc: 0,
        look0: me.look,
        tilt0: me.tilt,
        face: wall ? Math.atan2(h.y - y, h.x - x) : null,
        then: null,
        z0: eye ?? 0,
        z1: h.kind === "ground" ? h.z : (eye ?? 0),
      };
      return;
    }
    if (h.kind === "roof") {
      go(h.x, h.y, false, { lift: roof(h.x, h.y, h.z - (height(h.x, h.y) ?? h.z)) + 0.3 });
      return;
    }
    if (h.kind === "ground") {
      const spot = beside(solid, h.x, h.y);
      go(...(barred() && drowned(...spot) ? (shore(...spot, drowned, dry) ?? spot) : spot));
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
  const leave = (x: number, y: number, down = true, more: More = {}): void => {
    if (!down) me.indoors = null;
    go(x, y, down, more);
  };
  /** The photo camera changes its lens, any other its place behind him. */
  const closer = (out: number): void => {
    if (left) {
      wanted = THREE.MathUtils.clamp(wanted * Math.exp(out), lens.longest, lens.widest);
      return;
    }
    const { camera } = world.get(),
      eyes = camera === "eyes";
    behind = zooms(behind.eyes === eyes ? behind : { ...behind, owed: 0, eyes }, out);
    if (behind.eyes !== eyes) world.set({ camera: behind.eyes ? "eyes" : "shoulder" });
  };
  /** How far he sits. On a platform he stands. */
  const sunk = ({ seat: { on }, way }: Rest): number => (on?.stands ? 0 : way.there);
  const standable = (x: number, y: number): boolean => {
    const room = indoors(),
      clear = (all: readonly { x: number; y: number; r: number }[]): boolean =>
        all.every((p) => Math.hypot(p.x - x, p.y - y) > p.r + ROOM);
    if (room) return room.ground(x, y, eye ?? 0) !== null && clear(room.posts(x, y, eye ?? 0));
    return (
      !solid(x, y) &&
      !(barred() && drowned(x, y)) &&
      Math.abs(surface(x, y, (eye ?? 0) + me.lift) - (eye ?? 0)) < STEP_UP &&
      clear(posts(x, y, 1))
    );
  };
  /** Down on a seat, or up from it. Says whether he does it. */
  const sit = (to: Seat | null): boolean => {
    if (!to) {
      if (!rests || rests.up || (offered.within && !getsOff())) return false;
      gets();
      return true;
    }
    if (rests || left || trip || fling || riding() || eye === null || me.lift > 0.5) return false;
    rests = {
      seat: to,
      x: me.x,
      y: me.y,
      ground: eye,
      low: eye,
      t: 0,
      long: calm.matches
        ? 0.01
        : to.on
          ? Math.max(BOARDS, Math.hypot(to.on.step.x - me.x, to.on.step.y - me.y) / JOGS / WALKS)
          : DOWN,
      up: false,
      turned: wrap(to.face + (to.looks ?? 0) - me.look),
      way: { x: me.x, y: me.y, foot: 0, there: 0 },
      free: !to.on,
    };
    Object.assign(m, parked(m.face));
    hop = 0;
    return true;
  };
  /** Whether there is ground for him to get off to. Only behind doors can he be where there is none. */
  const getsOff = (): boolean => {
    const on = rests?.seat.on,
      was = eye;
    if (on?.open !== false) return true;
    eye = on.road;
    const to = landingBy(on, standable);
    eye = was;
    return to !== null;
  };
  const gets = (): void => {
    if (!rests) return;
    if (rests.seat.on) {
      rests.up = true;
      return;
    }
    const [x, y] = leaves(rests.seat, rests, standable),
      room = indoors(),
      low = room ? rests.low : surface(x, y, rests.low + 1);
    rests = { ...rests, x, y, low, ground: low, up: true };
  };
  /** The place beside the car where he comes to the street. */
  const alight = (r: Rest, on: Aboard): void => {
    if (on.land) {
      const at = on.land();
      r.x = at.x;
      r.y = at.y;
      r.ground = at.z;
      return;
    }
    eye = on.road;
    [r.x, r.y] = alights(on, standable);
    r.ground = surface(r.x, r.y, on.road + 1);
  };
  /** Something else happens to him: he stands before the seat at once. */
  const risen = (): void => {
    if (!rests) return;
    const {
      seat: { on, face },
    } = rests;
    if (!rests.up) gets();
    if (on && rests.t > WALKS) alight(rests, on);
    ({ x: me.x, y: me.y, ground: eye } = rests);
    if (!on) m.face = face;
    rests = null;
  };
  const resting = (dt: number, asks: boolean): void => {
    if (!rests) return;
    const {
        seat: s,
        seat: { on },
        way,
      } = rests,
      faced = s.face,
      was = way.there,
      x0 = me.x,
      y0 = me.y;
    on?.goes(dt);
    if (on?.align) {
      rests.turned = wrap(s.face - me.look);
      on.align = undefined;
    }
    if (on?.gone) {
      risen();
      return;
    }
    rests.free ||= !asks;
    if (asks && rests.free && !rests.up && rests.t > GETS) {
      if (on?.open === false && way.foot === 1) {
        on.tries = true;
        rests.free = false;
      } else gets();
    }
    /** Before shut doors he waits until they open. */
    const before = on?.open === false && !rests.up && rests.t < WALKS ? Math.min(rests.t, WALKS * WAITS) : rests.t;
    rests.t = Math.min(
      1,
      Math.max(
        0,
        before +
          ((rests.up ? -1 : on?.open === false && before === WALKS * WAITS ? 0 : 1) * dt) /
            (on && !calm.matches && (rests.up || before > WALKS) ? BOARDS : rests.long),
      ),
    );
    if (on && rests.up && before > WALKS && rests.t <= WALKS) alight(rests, on);
    ({ x: me.x, y: me.y } = onWay(rests.t, rests, s, way));
    me.look += wrap(s.face - faced) * was;
    if (!rests.up) {
      me.look += rests.turned * (way.there - was);
      m.face = wrap(m.face + wrap(s.face - m.face) * (was < 1 ? (way.there - was) / (1 - was) : 1));
    }
    if (on) {
      if (way.foot < 1 && Math.hypot(me.x - x0, me.y - y0) > 0.2 * dt)
        m.face = wrap(m.face + wrap(Math.atan2(me.y - y0, me.x - x0) - m.face) * (1 - Math.exp(-TURNS * dt)));
      const under = surface(me.x, me.y, rests.ground + 1);
      rests.low = eye =
        way.foot < 1 ? under + (on.floor - under) * THREE.MathUtils.smoothstep(way.foot, STEPS_UP, 1) : on.floor;
    }
    m.vx = m.vy = fall = 0;
    if (rests.up && rests.t === 0) risen();
  };
  /** The free height over his feet, for whoever is under something. */
  const headroom = (): number => {
    const z = (eye ?? 0) + me.lift,
      lids = indoors() ? [] : [lidAt(me.x, me.y, z), roofAt(me.x, me.y, z)];
    return Math.min(tall.under(me.x, me.y, z) + HEAD - z, ...lids.map((lid) => (lid === null ? Infinity : lid - z)));
  };
  /** Even enough to lie on, the way he faces. */
  const level = (): boolean =>
    indoors() !== null || lying(slopes((x, y) => surface(x, y, (eye ?? 0) + me.lift + 1), me.x, me.y, m.face));
  /** On his own feet, and on the ground: only there he crouches. A step down does not get him up. */
  const afoot = (runs = false): Afoot => ({
    may:
      !left &&
      !trip &&
      !rests &&
      !fling &&
      !drop &&
      !flying &&
      !aloft &&
      !jumped &&
      !hold.down &&
      !bound &&
      blown === null &&
      jet.now === null &&
      riding() === null &&
      stage?.act !== "crouch" &&
      !emotes.stands() &&
      me.lift - rest() < (squat.down ? EDGE : STEP_UP),
    room: headroom(),
    lies: (squat.flat || squat.press !== null) && emotes.now() === null && level(),
    runs,
    holds: input.pushed("crouch") || input.pushed("close"),
  });
  /** How much lower his eyes are now than on his feet. */
  const bows = (): number => (left ? 0 : dip(squat, crouched().slides, brow()));
  /** The button for it: down, and up again; held, flat on the ground. */
  const crouches = (): boolean => {
    const was = squat;
    squat = tapped(squat, afoot(), m);
    if (squat.down && !was.down) input.walks();
    if (squat.slide) rumble("landing", 0.25, 0.35, crouch.slide.lasts * 600);
    return was.down || squat.down;
  };
  const lowers = (dt: number, runs: boolean): void => {
    const was = squat,
      facts = afoot(runs);
    squat = lowered(squat, facts, dt);
    if (!was.press || squat.press || !squat.down || squat.flat) return;
    if (!facts.holds && was.press.up) note({ symbol: "", says: "Too low to stand up here" }, SAYS);
    if (facts.holds && emotes.now() === null && !facts.lies)
      note({ symbol: "", says: "Too steep to lie down here" }, SAYS);
  };
  /** What a trick goes by. The stick that looks around picks it, and the one that steers when the thumb is on the hop button; the brake counts as a push ahead, because it lifts the back wheel. */
  const stunt = (ride: Vehicle): Now => {
    const [ax, ay] = input.stick("look"),
      [bx, by] = input.stick("walk"),
      pad = input.device() === "pad",
      brakes = pad ? input.hold("sink") > 0.5 : by < -0.3,
      way: [number, number] = Math.hypot(ax, ay) > 0.3 ? [ax, ay] : [bx, brakes ? 1 : pad ? Math.min(0, by) : 0];
    return { ride, speed: Math.hypot(m.vx, m.vy), air: me.lift > rest() + 0.03, hop: input.hold("jump") > 0.5, way };
  };
  const hops = (): void => {
    if (!hop && !trip) {
      hop = 0.001;
      jumped = true;
      if (stage?.act === "crouch") stage = null;
      leap = LEAP * Math.sqrt(trained("running", "jump") * years().hop);
      happen("jumped");
    }
  };
  /** He and what he rides leave the ground. */
  const bounds = (high: number): void => {
    if (me.lift > rest() + 0.02 || m.down) return;
    fall = Math.sqrt(2 * G * high);
    me.lift += 0.01;
    rumble("jump", 0.1, 0.25, 60);
  };
  /** A trick went wrong: he flies on without his ride, and that one slides over the street by itself. */
  const spills = (row: Trick, ride: Vehicle): void => {
    const [keeps, up] = thrownBy(row),
      { vx: sx, vy: sy } = m;
    spilt = loses(
      ride,
      { x: me.x, y: me.y, z: (eye ?? 0) + rest(), face: m.face, vx: sx, vy: sy },
      m.lean < 0 ? -1 : 1,
    );
    if (!throws(sx * keeps, sy * keeps, up, undefined, false, true)) spilt = null;
  };
  const jump = () => {
    if (blown !== null) return true;
    const ride = riding();
    if (jet.now && !left) return aces.hops(input.stick("walk")[0]);
    if (left) return false;
    if (drop) {
      if (drop.act === "falls") {
        drop = opened(drop);
        hush();
        rumble("wind", 1, 1, 420);
      }
      return true;
    }
    if (rests?.seat.on?.rings && offered.within) {
      rests.seat.on.rings();
      return true;
    }
    if (rests) {
      if (rests.seat.on?.open === false && offered.within) rests.seat.on.tries = true;
      else sit(null);
      return true;
    }
    if (ride && !m.down && tricks.press(stunt(ride))) return true;
    if (ride && (own(ride).engine || own(ride).motor)) {
      taps = own(ride).motor ? uni.uT.value : null;
      return true;
    }
    if (ride) {
      bounds(own(ride).hop);
      return true;
    }
    if (me.lift > rest() + NEAR) return false;
    if (squat.flat) {
      squat = gotUp(squat, { room: headroom() });
      return true;
    }
    if (squat.down && headroom() < crouch.stands) return true;
    /** He hops at once, and because this says so the key counts as held only a quarter of a second later: then it takes him on into the air. */
    hops();
    return true;
  };
  /** A long fall begins, with the speed that he has. */
  const plunges = (): void => {
    drop = dropped(m.vx, m.vy, fall, m.face);
    fell = me.lift;
    told = -Infinity;
    aloft = flying = flew = false;
    rises = null;
    stage = null;
    hop = shoots = heat = 0;
  };
  /** Out of what he flies in. The plane goes on without him, and he falls beside it. */
  const bail = (): boolean => {
    const { fly } = world.get(),
      own = jet.now;
    if (
      left ||
      trip ||
      drop ||
      rests ||
      fling ||
      riding() ||
      indoors() ||
      !(own ? !jet.run.down : flying) ||
      !jumps(fly, past())
    )
      return false;
    if (me.lift - rest() < opens.least) {
      note({ symbol: "", says: "Too low to jump" }, SAYS);
      return true;
    }
    const z = (eye ?? 0) + me.lift,
      craft = own ?? (fly === "plane" ? SMALL : null),
      v = Math.hypot(m.vx, m.vy),
      way = m.face;
    fall = Math.min(0, own ? jet.run.up : rise) - PUSHED;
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
  /** It hurts. A child only sits down. */
  const pains = (kind: "landing" | "crash", much: number): void => {
    if (!young()) happen("hurt", kind, much);
    else if (!riding()) small.sat ??= 0;
  };
  /** The height of the roof that carries him, and 0 over the street. */
  const rest = (): number =>
    carries(aloft ? roof(me.x, me.y) : underfoot(roof, me.x, me.y, me.lift, takes), me.lift, takes);
  /** Down he comes. Water takes him softly, stone does not. */
  const falls = (dt: number, base: number): void => {
    fall = Math.max(-SINK, fall - (jumped ? PULL : G) * dt);
    me.lift += fall * dt;
    if (me.lift > base) return;
    me.lift = base;
    comesDown(-fall);
  };
  /** His feet meet the ground or a roof. */
  const comesDown = (speed: number): void => {
    fall = 0;
    if (speed > 2) rumble("landing", speed / 14, speed / 8, 90);
    if (speed > HARSH && !drowned(me.x, me.y)) pains("landing", speed);
  };
  const carried = (dt: number, going: number): void => {
    if (!trip) return;
    if (trip.rush) {
      rushed(dt, going, trip.rush);
      return;
    }
    if (going > 0.2 && !trip.firm) {
      trip = null;
      return;
    }
    trip.t = Math.min(1, trip.t + dt / trip.long);
    const e = trip.firm ? trip.t : trip.t < 0.5 ? 4 * trip.t ** 3 : 1 - (-2 * trip.t + 2) ** 3 / 2,
      dx = trip.x - trip.x0,
      dy = trip.y - trip.y0;
    me.x = trip.x0 + dx * e;
    me.y = trip.y0 + dy * e;
    me.lift = trip.l0 + (trip.l1 - trip.l0) * e + Math.sin(Math.PI * e) * trip.arc;
    m.vx = m.vy = fall = 0;
    if (trip.firm) {
      m.vx = dx / trip.long;
      m.vy = dy / trip.long;
    }
    if (Math.hypot(dx, dy) > 1) m.face = wrap(m.face + wrap(Math.atan2(dy, dx) - m.face) * (1 - Math.exp(-8 * dt)));
    if (trip.face !== null) {
      me.look = trip.look0 + wrap(trip.face - trip.look0) * e;
      me.tilt = trip.tilt0 + (0.12 - trip.tilt0) * e;
    }
    if (trip.t < 1) return;
    const { then } = trip;
    trip = null;
    aloft = me.lift > rest() + 0.5;
    then?.();
  };
  /** Notes what a ride runs into, before the knock takes its speed. What has not been drawn yet is no contact. */
  const meets = (
    contact: (at: { x: number; y: number; vx: number; vy: number }) => Contact | null,
    ahead = 0,
  ): boolean => {
    if (!riding() || !ready(me.x, me.y)) return false;
    const c = contact({ x: me.x + Math.cos(m.face) * ahead, y: me.y + Math.sin(m.face) * ahead, vx: m.vx, vy: m.vy });
    if (c) touches.push(c);
    return c !== null;
  };
  /** The rough map of the roofs can stop him more than a metre before the wall that is drawn, so we look a little ahead of the front wheel too. */
  const meetsWall = (): void => {
    const ride = riding(),
      tall = (eye ?? 0) + brow() + me.lift - low - bows(),
      wall = (at: { x: number; y: number; vx: number; vy: number }) => atWall(wallsNear(walls, at.x, at.y, tall), at);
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
      lane = trip || left ? null : (inn?.lane(x, y, (eye ?? 0) + me.lift) ?? chute.lane(x, y, (eye ?? 0) + me.lift));
    if (eye === null || (trip && (trip.rush || trip.t < 0.97)) || (me.indoors != null && !inn)) return;
    if (lane) {
      [me.x, me.y] = lane.hold(x, y);
      within = 0;
      return;
    }
    if (room) room.carry(dt, eye);
    const tall = eye + brow() + me.lift - low - bows();
    [me.x, me.y] = clearOf(
      walls,
      me.x,
      me.y,
      tall,
      room || tight(me.x, me.y) || narrows(me.x, me.y) || climbing(me.x, me.y) ? 0.42 : 0.7,
    );
    if (ride) {
      const nose = Math.max(0, own(ride).long - NOSE),
        nx = me.x + Math.cos(m.face) * nose,
        ny = me.y + Math.sin(m.face) * nose,
        [cx, cy] = clearOf(walls, nx, ny, tall, NOSE);
      me.x += cx - nx;
      me.y += cy - ny;
    }
    if (me.x !== x || me.y !== y) meetsWall();
    const wx = me.x,
      wy = me.y;
    const was = { vx: m.vx, vy: m.vy };
    let met: Box | null = null,
      touch: { at: { x: number; y: number }; n: { x: number; y: number }; deep: number } | null = null;
    if (room) [me.x, me.y] = offPosts(room.posts(me.x, me.y, eye), me.x, me.y, 0.25);
    else if (me.lift < 1.6) {
      for (const box of boxes)
        for (const [nose, wide] of ride ? hullOf(own(ride)) : ON_FOOT) {
          const nx = me.x + Math.cos(m.face) * nose,
            ny = me.y + Math.sin(m.face) * nose,
            [cx, cy] = offBoxes([box], nx, ny, wide);
          if (cx === nx && cy === ny) continue;
          const mine = yields(box, nx - cx, ny - cy),
            deep = Math.hypot(cx - nx, cy - ny),
            n = { x: (cx - nx) / deep, y: (cy - ny) / deep };
          met = box;
          if (deep > (touch?.deep ?? 0)) touch = { at: { x: nx - n.x * wide, y: ny - n.y * wide }, n, deep };
          me.x += (cx - nx) * mine;
          me.y += (cy - ny) * mine;
        }
    }
    if (!room) {
      if (me.x !== wx || me.y !== wy) meets((at) => atCar(me.x - wx, me.y - wy, at, met ? named(met) : undefined));
      meets((at) => atPost(stems, at));
      yielding(x, y);
      /** Two cars that crash share the blow by their weight and by where they meet. */
      const got =
        met && touch && ride && own(ride).draw === "motor"
          ? clashes?.(met, { ...was, face: m.face, spin: twist.spin }, touch.at, touch.n)
          : null;
      if (got) {
        Object.assign(m, was);
        shoved(m, twist, got);
      }
      const past = brush(stems, { x: me.x, y: me.y, vx: m.vx, vy: m.vy, face: m.face }, dt);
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
      !trip &&
      !left &&
      solid(me.x, me.y) &&
      roof(me.x, me.y) > over(height(me.x, me.y), deckAt(me.x, me.y), (eye ?? 0) + me.lift, me.lift)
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
  /** He gets up as he lies: brisk after a stumble, slower when a car had him and slower still when he is old. For his own eyes he comes round to where his body will look. */
  const getsUp = (f: Tumble, body: Lying, dt: number): void => {
    const age = rising(f);
    if (age === null) return;
    /** In the water nobody gets up: what brings him ashore takes over. */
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
  const surface = (x: number, y: number, z: number): number => {
    const under = beneath(x, y),
      step = spiralAt(x, y, z);
    if (step !== null) return step;
    if (under !== null && z < under + 2.2) return under;
    const ground = height(x, y) ?? eye ?? 70,
      deck = deckAt(x, y),
      top = deck !== null && z > deck - 2.5 ? Math.max(ground, deck) : ground,
      pond = floats() ? wet(x, y) : ice(x, y);
    return pond === null ? top : Math.max(top, pond);
  };
  const floor = (room: Inside | null): number => {
    const lane =
      trip?.z0 === undefined
        ? (mall()?.lane(me.x, me.y, (eye ?? 0) + me.lift) ??
          (room ? null : chute.lane(me.x, me.y, eye === null ? Infinity : eye + me.lift)))
        : null;
    if (lane) return lane.floor(me.x, me.y);
    if (room)
      return trip?.z0 !== undefined && trip.z1 !== undefined
        ? trip.z0 + (trip.z1 - trip.z0) * trip.t
        : (room.ground(me.x, me.y, eye ?? room.walk.story(me.indoors ?? 0).floor) ?? eye ?? 0);
    return surface(me.x, me.y, eye === null ? Infinity : eye + me.lift);
  };
  const barred = (): boolean => !floats() && !left && !indoors() && uni.uSeason.value.x < 0.5;
  const dry = (x: number, y: number): boolean =>
    (at(x, y) !== undefined || (!coming(x, y) && far(x, y) !== null)) && !solid(x, y) && roof(x, y) === 0;
  const floating = (dt: number, up: number): void => {
    if (trip || !barred() || me.lift > ABOVE + 0.4 || up > 0.1 || !drowned(me.x, me.y)) {
      afloat = 0;
      return;
    }
    afloat += dt;
    if (afloat < PATIENCE) return;
    afloat = 0;
    const spot = shore(me.x, me.y, drowned, dry);
    if (spot) go(...spot, true, { seen: true, face: Math.atan2(spot[1] - me.y, spot[0] - me.x) });
  };
  const onIce = (x: number, y: number): boolean =>
    chute.lane(x, y, eye === null ? Infinity : eye + me.lift) !== null ||
    iced(ice(x, y), deckAt(x, y), eye === null ? null : eye + me.lift);
  const GUARDS = { ...rows.walk, ...rows.skates.guards };
  /** He has the ice skates on and stands beside the ice. */
  const laced = (): boolean => {
    const { ride } = world.get();
    return (
      ride === "skates" &&
      footing === null &&
      !left &&
      !indoors() &&
      waits(rows.skates.needs, uni.uSeason.value.x) === null
    );
  };
  /** Off his ground he goes on for a moment, so that a crack in the paving does not stop him. */
  const stood = (dt: number): void => {
    const { ride } = world.get(),
      row = ride === "walk" ? null : rows[ride];
    if (!row?.ground || !row.stroke) {
      footing = null;
      return;
    }
    const now = footingOn(row.ground, {
      ice: onIce(me.x, me.y),
      dry: waits(["dry"], uni.uSeason.value.x) === null,
      deck: deckAt(me.x, me.y) !== null,
      paved: () => paved(me.x, me.y),
    });
    if (now === undefined) return;
    turned = now === footing ? 0 : turned + dt;
    if (turned > (now === null ? row.stroke.gone : 0.1)) {
      footing = now;
      turned = 0;
    }
  };
  const drowned = (x: number, y: number): boolean => {
    const pond = wet(x, y);
    if (pond === null) return false;
    const deck = deckAt(x, y);
    return deck === null || eye === null || eye + me.lift <= deck - 2.5;
  };
  const free = (a: number, b: number, room: Inside | null, climb: number): boolean => {
    if (mall()?.lane(a, b, (eye ?? 0) + me.lift) ?? (room ? null : chute.lane(a, b, (eye ?? 0) + me.lift))) return true;
    if (room) return room.ground(a, b, eye ?? 0) !== null;
    if (coming(a, b)) return false;
    const ride = riding();
    if (me.lift < (ride ? own(ride).leap : 1) && barred() && drowned(a, b) && !drowned(me.x, me.y)) return false;
    const jumps = room || ride ? 0 : hop,
      lift = me.lift + jumps,
      top = (eye ?? 0) + lift;
    return passes(
      (x, y) => roof(x, y) > over(height(x, y), deckAt(x, y), top, lift) + climb && !down(x, y, top),
      me.x,
      me.y,
      a,
      b,
    );
  };
  /** A team of dogs never runs into a wall: how fast it may go with the room that its line has ahead. */
  const pulled = (ride: Vehicle, wish: Wish, dt: number): number => {
    const { team, brake } = own(ride);
    if (!team) return Infinity;
    const home = { x: me.x, y: me.y, face: m.face },
      half = longOf(team) / 2,
      middle = along(home, m.bend, half),
      trunks = posts(middle.x, middle.y, half + 2),
      top = (eye ?? 0) + me.lift + 1;
    const open = () => {
        let level: number | null = null;
        return (a: number, b: number): boolean => {
          const z = surface(a, b, top),
            step = level === null ? 0 : Math.abs(z - level),
            [x, y] = offBoxes(boxes, ...offPosts(trunks, a, b, 0.55), 0.6);
          level = z;
          return step < STEP_DOGS && x === a && y === b && free(a, b, null, 0);
        };
      },
      way = fold(home, m.bend, team, open);
    m.bend += (way - m.bend) * (1 - Math.exp(-FOLD * dt));
    const ahead = roomAhead(home, m.bend, team, Math.hypot(m.vx, m.vy), brake, open()),
      most = allowed(team, brake, ahead);
    line = closed(team, ahead);
    if (most < 0.4) wish.go = 0;
    return most;
  };
  const settle = (dt: number, room: Inside | null, ride: Vehicle | null): void => {
    const ground = floor(room);
    if (eye === null || skated !== null) {
      eye = ground;
      me.lift = skated ?? me.lift;
      return;
    }
    if (planted && !room && me.x === planted[0] && me.y === planted[1] && me.lift < LOW) {
      eye = surface(me.x, me.y, Infinity);
      return;
    }
    planted = null;
    const was = eye,
      flying = ride ? me.lift > rest() + 0.05 : false;
    if (
      !trip &&
      (ride
        ? flying || was - ground > DROP
        : !left && !room && !aloft && (me.lift > rest() + 0.05 || was - ground > EDGE))
    ) {
      eye = ground;
      me.lift = Math.max(0, me.lift + was - ground);
    } else eye += (ground - eye) * (1 - Math.exp(-(ride ? own(ride).follow : 9) * dt));
    if (left) me.lift = Math.max(0, me.lift + was - eye);
  };
  const wheels = (dt: number, ride: Vehicle, wish: Wish, most: number): void => {
    const row: Wheels = own(ride),
      base = rest(),
      face = m.face,
      c = Math.cos(face),
      s = Math.sin(face);
    skated = ride === "skates" ? chute.skates(m, me, wish, (eye ?? 0) + me.lift, dt) : null;
    if (skated !== null) {
      fall = 0;
      me.look += wrap(m.face - face);
      if (quiet > 0.9) me.look += wrap(m.face - me.look) * (1 - Math.exp(-1.6 * dt));
      return;
    }
    if (me.lift > base + 0.02 || fall > 0) {
      falls(dt, base);
      return;
    }
    me.lift = base;
    fall = 0;
    const z = (eye ?? 0) + me.lift,
      slope =
        base || eye === null
          ? 0
          : THREE.MathUtils.clamp(
              (surface(me.x + c * 0.9, me.y + s * 0.9, z) - surface(me.x - c * 0.9, me.y - s * 0.9, z)) / 1.8,
              -0.25,
              0.25,
            );
    const upright = !m.down;
    roll(row, m, wish, { slope, most }, dt);
    spun(m, twist, dt);
    if (upright && m.down) rumble("tip", 1, 1, 320);
    const turned = wrap(m.face - face),
      speed = Math.hypot(m.vx, m.vy);
    /** In a slide the view goes with the car's way more than with its nose, so he sees it stand across the road. */
    const swung = ride && own(ride).engine && speed > 3 ? m.drift * SWUNG : 0;
    me.look += turned * (1 - swung);
    if (speed > 1.2 && (quiet > 0.9 || swung))
      me.look +=
        wrap(m.face + wrap(Math.atan2(m.vy, m.vx) - m.face) * swung - me.look) *
        (1 - Math.exp(-(quiet > 0.9 ? 2.4 : 1.2) * dt));
  };
  /** Under warm air: the fire lifts him slowly, and he is on his feet again when the basket stands. Over water it does not come down. */
  const hangs = (b: Buoy, dt: number, up: number, base: number): void => {
    const over = barred() && drowned(me.x, me.y),
      low = over ? Math.max(base, ABOVE) : base;
    if (!aloft) {
      rises = base + HOVERS;
      heat = 0;
    }
    if (rises !== null && (up < -0.1 || me.lift >= rises)) rises = null;
    const asks = rises === null ? up : 1;
    aloft = true;
    fall = 0;
    sky.burns = asks > 0.1;
    heat = warmed(b, heat, asks, me.lift - low, dt);
    me.lift = Math.min(HIGH, Math.max(low, me.lift + heat * dt));
    if (me.lift >= HIGH) heat = Math.min(0, heat);
    if (me.lift <= low + 0.02) {
      heat = Math.max(0, heat);
      if (asks <= 0 && !over) aloft = false;
    }
  };
  const climbs = (dt: number, up: number): void => {
    sky.burns = false;
    if (left) {
      const k = lens.rise * up * dt;
      if (k < 0 && me.lift < -k) low = Math.min(lens.low, low - k - me.lift);
      else if (k > 0 && low > 0) {
        low = Math.max(0, low - k);
        return;
      }
      me.lift = Math.min(HIGH, Math.max(0, me.lift + k));
      return;
    }
    const base = rest();
    if (stage?.act === "crouch") {
      if (up < 0.1 && rises === null) {
        if (stage.t >= TAPS) {
          stage = null;
          hops();
        }
        return;
      }
      if (stage.t < CROUCH) return;
      off();
    } else if (up > 0.1 && !aloft && !trip && !indoors() && world.get().fly === "arms" && me.lift - base < 2) {
      if (me.lift <= base + 0.02) {
        stage = { act: "crouch", t: 0, hard: 1 };
        return;
      }
      off();
    }
    if (aloft && !trip && balloon()) {
      giggles(dt, up, base);
      return;
    }
    const { buoy } = flyers[world.get().fly];
    if (buoy && !trip && !indoors() && (aloft || up > 0.1)) {
      hangs(buoy, dt, up, base);
      return;
    }
    heat = 0;
    const to = me.lift + (up * (10 + me.lift * 0.5) + shoots) * dt,
      pushed = shoots * dt;
    shoots = shoots < 0.5 ? 0 : shoots * Math.exp(-FADES * dt);
    if (rises !== null && Math.abs(up) < 0.1 && me.lift < rises - 0.15) {
      me.lift = Math.min(rises, me.lift + pushed + (rises - me.lift) * (1 - Math.exp(-LIFTS * dt)));
      return;
    }
    rises = null;
    const on = flying && glides(flyers[world.get().fly], Math.hypot(m.vx, m.vy), up);
    if (on) me.lift = Math.max(me.lift, base);
    if (up > 0.1) {
      aloft = true;
      fall = 0;
    } else if (me.lift <= base + 0.02 && !on) {
      aloft = false;
      if (fall < 0) comesDown(-fall);
      fall = 0;
    }
    if (!aloft && !trip && base > 0 && !fall && me.lift - base <= STEP.down) return;
    if (!aloft && !trip && me.lift > base + 0.02) {
      if (me.lift - base > opens.high && !indoors() && packed(world.get().fly, past())) plunges();
      else falls(dt, base);
      return;
    }
    if (!trip && !indoors() && barred() && me.lift < 12 && drowned(me.x, me.y)) {
      const soft = settling(me.lift, ABOVE, Math.max(0, -up) * (10 + me.lift * 0.5), dt);
      me.lift = Math.min(HIGH, up > 0 ? Math.max(to, soft) : soft);
      return;
    }
    me.lift = THREE.MathUtils.clamp(
      sinks(up < 0 ? Math.max(base, to) : to, base, up > 0 || on || shoots > 0 || trip !== null, dt),
      0,
      HIGH,
    );
  };
  /** Down from high up: he falls, and the key opens the parachute. */
  const drops = (d: Drop, dt: number, wish: Wish, up: number): void => {
    const base = rest(),
      was = d.face,
      now = fallen({ ...d, vx: m.vx, vy: m.vy }, { ahead: wish.ahead, side: wish.side, look: me.look }, dt);
    /** With the trigger he can still fly on by himself. The key for that on a keyboard is the one for the parachute. */
    if (d.act === "falls" && up > 0.1 && input.device() === "pad" && world.get().fly === "arms" && !past()) {
      drop = null;
      aloft = flying = true;
      fall = 0;
      return;
    }
    drop = now;
    if (d.act !== "falls") me.look = wrap(me.look + wrap(now.face - was));
    else me.look = wrap(me.look - wish.side * dt);
    Object.assign(m, { vx: now.vx, vy: now.vy, face: now.face, lean: now.bank });
    fall = now.vz;
    me.lift += fall * dt;
    if (warns(now, me.lift - base) && uni.uT.value - told > AGAIN * 4) {
      told = uni.uT.value;
      note({ symbol: "figure.fall", says: "Open the parachute", action: "jump" }, SAYS);
    }
    if (me.lift > base) return;
    const sinks = -fall,
      wet = drowned(me.x, me.y),
      hangs = d.act !== "falls";
    me.lift = base;
    drop = null;
    fall = 0;
    m.lean = 0;
    rumble("landing", sinks / 14, sinks / 8, 90);
    if (sinks > HARSH && !(wet && barred())) pains("landing", sinks);
    if (!hangs) return;
    if (softly(sinks)) soars = false;
    if (!wet || !barred()) {
      const where = WHAT.landed.kinds.find(
        (kind) =>
          kind === spot({ high: base, ice: wet && ice(me.x, me.y) !== null, lawn: onHill() && !paved(me.x, me.y) }),
      );
      if (where) happen("landed", where, fell);
    }
  };
  /** A wall in the air: once in a while, however long he leans on it. */
  const crashes = (lost: number): boolean => {
    const now = performance.now() / 1000;
    if (lost < CRASH || now - crashed < AGAIN) return false;
    crashed = now;
    rumble("wall", 1, 1, 260);
    pains("crash", hurts(lost));
    return true;
  };
  const off = (): void => {
    aloft = true;
    fall = 0;
    if (balloon()) {
      stage = null;
      return;
    }
    stage = { act: "off", t: 0, hard: 1 };
    shoots = PUSH;
  };
  /** A toddler does not fly: it giggles, and that lifts it. */
  const balloon = (): boolean => tiny() && world.get().fly === "arms";
  const giggles = (dt: number, up: number, base: number): void => {
    const low = barred() && drowned(me.x, me.y) ? Math.max(base, ABOVE) : base;
    powers.up = floated(powers.up, me.lift - low, up > 0.1, dt);
    powers.giggles = up > 0.1 ? 1 : 0;
    me.lift = THREE.MathUtils.clamp(me.lift + powers.up * dt, Math.min(low, me.lift + 2 * dt), HIGH);
    if (me.lift <= base + 0.02 && powers.up <= 0) {
      aloft = flying = flew = false;
      fall = powers.up = powers.giggles = 0;
    }
  };
  /** It runs into a house and comes out behind it. */
  const bolts = (room: Inside | null, ride: Vehicle | null, wish: Wish): void => {
    const { walls: thin } = able;
    if (
      !tiny() ||
      !wish.hurry ||
      room ||
      ride ||
      trip ||
      rests ||
      left ||
      fling ||
      drop ||
      aloft ||
      powers.holds ||
      small.led ||
      small.sat !== null ||
      me.lift > 0.5 ||
      eye === null ||
      Math.hypot(wish.ahead, wish.side) < 0.5
    )
      return;
    const top = eye + me.lift,
      way = m.face,
      walled = (x: number, y: number): boolean =>
        roof(x, y) > over(height(x, y), deckAt(x, y), top, me.lift) && !down(x, y, top),
      meets = (nose: number): boolean => walled(me.x + Math.cos(way) * nose, me.y + Math.sin(way) * nose);
    /** It is stopped 0.7 m before a wall, so from about 20 degrees on it runs into it, and along it below that. */
    if (walled(me.x, me.y) || ![0.8, 1.2, 1.6, 2].some(meets)) return;
    const far = through(walled, (x, y) => (drowned(x, y) || coming(x, y) ? null : foots(x, y)), me, way);
    if (far === null) return;
    trip = {
      x0: me.x,
      y0: me.y,
      l0: me.lift,
      x: me.x + Math.cos(way) * far,
      y: me.y + Math.sin(way) * far,
      l1: 0,
      t: 0,
      long: far / thin.pace,
      arc: 0,
      look0: me.look,
      tilt0: me.tilt,
      face: null,
      then: null,
      firm: true,
    };
    happen("power", "wall");
  };
  /** What the wheel asked: up into the air, or let go of it. */
  const asked = (): void => {
    const { asks } = sky;
    sky.asks = null;
    if (asks === "down" && aloft) {
      aloft = false;
      rises = null;
    }
    if (asks !== "up" || left || indoors()) return;
    const base = rest();
    rises = me.lift - base < HOVERS ? base + HOVERS : null;
    if (world.get().fly === "arms" && me.lift <= base + 0.02) {
      stage = { act: "crouch", t: 0, hard: 1 };
      return;
    }
    aloft = true;
    fall = 0;
  };
  /** Around where it blew up, the nearest place to lie. */
  const laid = (): void => {
    for (let d = 0; d < 90; d += 3)
      for (let k = 0; k < 12; k += 1) {
        const a = m.face + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6),
          x = me.x + Math.cos(a) * d,
          y = me.y + Math.sin(a) * d;
        if (dry(x, y) && !(barred() && drowned(x, y))) {
          me.x = x;
          me.y = y;
          return;
        }
      }
  };
  const watches = (): void => {
    if (blown === null || uni.uT.value - blown < blast.watches) return;
    blown = null;
    me.lift = 0;
    laid();
    fling = thrown(0, 0);
    happen("blown");
  };
  const dwells = () => (smash && !riding() && uni.uT.value - smash.t < health.smash.watches ? smash : null);
  /** Fast into something: it blows up, and he sees it from behind before he is taken out. */
  const blows = (into: Into, v: number, craft?: { kind: number; coat: number }): void => {
    const own = craft?.kind ?? jet.now?.kind ?? 0,
      { long } = JETS[own],
      ahead = into === "wall" ? long * 0.8 : 0,
      floor = (eye ?? 0) + (into === "ground" ? rest() : 0);
    const z = (eye ?? 0) + me.lift,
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
                    wallsNear(walls, me.x + c * d - s * w * 8, me.y + s * d + c * w * 8, z + up),
                  ),
                ),
              ),
              [0, 0.5, -0.5, 1, -1].map((w) => ({ x: me.x - s * w * span, y: me.y + c * w * span, z, face: m.face })),
              size,
              eye ?? 0,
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
      { ...at, z: (eye ?? 0) + me.lift + (into === "wall" ? 2 : 1), floor, t: uni.uT.value, face: m.face, v, into },
      craft,
    );
    if (hit) jet.soots = [...jet.soots, hit].slice(-8);
    rumble("wall", 1, 1, 1400);
    jets.sinks();
    world.set({ fly: "arms" });
    aloft = flying = false;
    blown = uni.uT.value;
    fall = m.vx = m.vy = m.lean = 0;
  };
  /** The big plane is done for: he is out of it, on his own arms when it was still in the air. */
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
    aloft = flying = high;
    fall = 0;
    m.vx *= RECOIL;
    m.vy *= RECOIL;
    note({ symbol: "", says: wet ? `The ${thing} is in the river` : `The ${thing} is a wreck` }, SAYS);
  };
  /** The fighter does more than fly: over the top, round its own nose, and hard on the brake. Above houses the way down has to be free. */
  const turns = (was: Run, helm: Helm, dt: number, base: number, may: boolean): ReturnType<typeof aerobatic> => {
    const floor = (eye ?? 0) + base,
      c = Math.cos(was.face),
      s = Math.sin(was.face),
      { clear, tops } = aerial.loop,
      most = crafts.fighter.air.ceiling + tops;
    const next = aerobatic(
      was,
      helm,
      ace,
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
    ace = { ...ace, roll: 0, brake: false };
    if (next.began === "rights") {
      me.look = wrap(me.look + Math.PI);
      sight.flips();
    }
    if (next.began && next.began !== "rights")
      rumble("wind", next.began === "brake" ? 0.7 : 0.3, 0.6, next.began === "brake" ? 700 : 300);
    return next;
  };
  /** In the big plane he rolls, lifts off, flies and lands as run.ts says. Nose, tail and wings stop at walls, bridges and other planes. */
  const jetted = (dt: number, wish: Wish, up: number): void => {
    const base = rest(),
      was = { ...jet.run, lift: me.lift - base },
      dead = (jet.now?.harm ?? 0) >= 1,
      asks: Helm = {
        ahead: dead ? (was.down ? Math.min(0, wish.ahead) : -1) : (ace.ahead ?? wish.ahead),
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
      ground = eye ?? 0;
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
    aloft = flying = flew = true;
    soars = false;
    stage = null;
    hop = fall = shoots = 0;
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
  /** On the ice of a slide he sits down by himself, and at its end he gets up. */
  const sledges = (dt: number, wish: Wish, grounded: boolean): void => {
    const ice = grounded ? icy.at(me.x, me.y) : null,
      was = slipping;
    slipping =
      ice && slips(ice, slipping)
        ? slipped(squat.slide || !was ? Math.max(was, Math.cos(ice.way) * m.vx + Math.sin(ice.way) * m.vy) : 0, ice, dt)
        : 0;
    icy.rides = ice && slipping ? veers(ice, wish.side) : null;
    if (ice && icy.rides !== null) {
      if (!was) {
        input.walks();
        rumble("landing", 0.25, 0.35, 400);
      }
      squat = {
        ...squat,
        down: true,
        flat: false,
        press: null,
        slide: { t: Math.min(SAT_BY, squat.slide?.t ?? 0), way: icy.rides, from: slipping },
      };
    } else if (was) squat = gotUp({ ...squat, slide: null }, { room: headroom() });
  };
  const once = (dt: number, wish: Wish, up: number, most: number): void => {
    skated = null;
    const pace0 = jet.now ? jet.run.v : Math.hypot(m.vx, m.vy),
      airborne = jet.now ? !jet.run.down : spare && aloft;
    Object.assign(flight, {
      far: airborne && borrows(pace0, me.lift),
      swift: airborne && passing(pace0, me.lift, spare ? "handheld" : "strong"),
    });
    if (blown !== null) {
      watches();
      return;
    }
    if (jet.now && !left) {
      jetted(dt, wish, up);
      return;
    }
    const room = indoors(),
      ride = riding(),
      articulated = ride === "articulated" ? taken.now : null,
      from = articulated ? { x: me.x, y: me.y, face: m.face } : null,
      going = Math.min(1, Math.hypot(wish.ahead, wish.side)),
      lift0 = me.lift;
    const floor0 = room || trip || left ? 0 : rest(),
      perch = floor0 > 0 && !aloft && !fall && me.lift < floor0 + STEP.down;
    roofed = perch;
    takes = perch ? (ride ? STEP_UP : STEP.up) : !ride && !aloft && fall < 0 ? STEP.holds : NEAR;
    if (room || (up > 0 && squat.down && headroom() < crouch.stands)) up = 0;
    if (hop && up > 0) {
      me.lift += hop;
      hop = 0;
    }
    if (hop) {
      hop = Math.max(0, hop + leap * dt);
      leap -= PULL * dt;
    }
    if (!ride) m.jolt = 0;
    if (drop && (aloft || room || ride || trip || fling)) {
      drop = null;
      m.lean = 0;
    }
    if (room) me.lift = 0;
    else if (drop && !left) drops(drop, dt, wish, up);
    else if (!ride) climbs(dt, up);
    flying = aloft && !ride && !room && (flying || rises !== null || stage?.act === "off" || me.lift - rest() > LOW);
    if (ride || room || left || trip || fling) {
      soars = false;
      stage = null;
    } else if (me.lift > rest() + 0.02) {
      soars = flying
        ? world.get().fly === "arms" && !balloon()
        : !balloon() && flew && (soars || (me.lift - rest() > LOW && fall < -FALLING));
      sank = (lift0 - me.lift) / dt;
    } else if (soars && !aloft) {
      soars = false;
      shoots = 0;
      stage = lands(sank);
    }
    if (flying) flew = true;
    else if (!stage && me.lift <= rest() + 0.02) flew = false;
    if (!hop && me.lift <= rest() + 0.02) jumped = false;
    pace = build(laced() ? GUARDS : strides(feet(rows.walk)), pace, wish.hurry && going > 0.5, dt);
    if (trip) {
      if (!trip.rush && !trip.firm && (going > 0.2 || (ride && (wish.go > 0.2 || wish.brake > 0.2)))) trip = null;
    } else if (ride) wheels(dt, ride, wish, most);
    else if (fling) {
      const body = fling.thrown ? tumbling.his.now() : null;
      if (body) hop = leap = 0;
      if (!tumbles(fling, body ? body.falls : hop > 0 || (!room && me.lift > rest() + 0.1), dt)) {
        fling = null;
        tumbling.his.ends();
      } else if (body && !body.falls) getsUp(fling, body, dt);
      m.vx = body && dt ? (body.hips.x - me.x) / dt : (fling?.vx ?? 0);
      m.vy = body && dt ? (body.hips.y - me.y) / dt : (fling?.vy ?? 0);
    } else if (left) walk(LENS, m, wish, (wish.hurry ? lens.hurry : lens.pace) * Math.min(1, zoom / 40), false, dt);
    else if (drop) stage = null;
    else if (flying && balloon()) walk(GLIDE, m, wish, able.floats.pace, false, dt);
    else if (flying) {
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
      /** Who only falls keeps the speed with which he left the edge, and turns it a little. */
      const high = !room && !perch && aloft && me.lift > 0.5,
        airs = !room && !aloft && fall !== 0,
        top = airs
          ? Math.max(pace, Math.hypot(m.vx, m.vy))
          : high
            ? paceAt(me.lift, wish.hurry, boost) * trained("flying", "pace")
            : THREE.MathUtils.lerp(THREE.MathUtils.lerp(pace, crouch.pace, squat.much), crouch.flat.pace, squat.lies);
      sledges(dt, wish, !room && !perch && !high && !airs);
      if (squat.slide) {
        const { way } = squat.slide,
          v = slipping || slid(squat.slide);
        m.vx = Math.cos(way) * v;
        m.vy = Math.sin(way) * v;
        m.face = way;
      } else
        walk(
          high ? GLIDE : airs ? AIRS : rows.walk,
          m,
          kneels(stage) ? { ...wish, ahead: 0, side: 0 } : wish,
          top * (powers.holds ? able.lifts.pace : 1),
          view.away() > 0.5,
          dt,
        );
    }
    bolts(room, ride, wish);
    if (!trip && eye !== null && me.lift > lift0)
      me.lift = Math.min(me.lift, tall.under(me.x, me.y, eye + lift0) - eye);
    const fast: [number, number] = [m.vx, m.vy];
    let mx = m.vx * dt,
      my = m.vy * dt;
    if (!trip) {
      const climb = takes === NEAR ? 0 : takes,
        bars = (vx: number, vy: number): boolean => perch && !ride && steep(roof, me.x, me.y, vx, vy, me.lift),
        nose = flying ? flyers[world.get().fly].nose / Math.max(1e-6, Math.hypot(mx, my)) : 0;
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
        const base = articulated.joint ?? 0,
          angle = jointFollows(from, { x: me.x, y: me.y, face: m.face }, base),
          tail = jointRear({ x: me.x, y: me.y, face: m.face }, angle),
          before = jointRear(from, base),
          radius = tail.wide / 2;
        const top = (eye ?? 0) + me.lift + brow();
        let room = true;
        for (let d = tail.rear + radius; d <= tail.front; d += radius) {
          const x = tail.x + tail.dx * d,
            y = tail.y + tail.dy * d,
            [a, b] = clearOf(walls, x, y, top, radius),
            [u, v] = offBoxes(boxes, x, y, radius);
          if (!solid(x, y) && Math.hypot(a - x, b - y, u - x, v - y) < 0.06) continue;
          const px = before.x + before.dx * d,
            py = before.y + before.dy * d,
            [c, e] = clearOf(walls, px, py, top, radius),
            [j, k] = offBoxes(boxes, px, py, radius);
          if (
            solid(x, y) ||
            Math.hypot(a - x, b - y, u - x, v - y) > Math.max(0.06, Math.hypot(c - px, e - py, j - px, k - py))
          ) {
            room = false;
            break;
          }
        }
        if (room) articulated.joint = angle;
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
      /** With nothing under him a hop is a jump: he flies on from there, over the gap to the next roof. */
      if (
        hop &&
        !room &&
        !ride &&
        !left &&
        (me.lift - rest() > STEP.down || roof(me.x, me.y) + SOLE > me.lift + takes)
      ) {
        me.lift += hop;
        fall = leap;
        hop = leap = 0;
      }
      if (!room && !ride && !left && !aloft && !fall) {
        const base = rest();
        if (base > 0) me.lift = treads(me.lift, base, Math.hypot(m.vx, m.vy), dt) ?? me.lift;
      }
    }
    if (flying && flyers[world.get().fly].least && (m.vx !== fast[0] || m.vy !== fast[1]))
      me.lift = Math.min(HIGH, me.lift + CLEARS * dt);
    const lost = Math.hypot(fast[0] - m.vx, fast[1] - m.vy);
    if (squat.slide && Math.hypot(m.vx, m.vy) < (slipping || slid(squat.slide)) * crouch.slide.stops)
      squat = { ...squat, slide: null };
    if (flying && world.get().fly === "plane" && bursts(lost, true) && !hallowed(me, HUSH)) {
      [m.vx, m.vy] = fast;
      blows("wall", Math.hypot(...fast), SMALL);
      return;
    }
    if (flying && crashes(lost)) [m.vx, m.vy] = fast.map((v) => -v * RECOIL);
    if (left) {
      const dx = me.x - left.x,
        dy = me.y - left.y,
        far = Math.hypot(dx, dy);
      if (far > lens.far) {
        me.x = left.x + (dx / far) * lens.far;
        me.y = left.y + (dy / far) * lens.far;
      }
    }
    carried(dt, going);
    bump(dt, room);
    if (eye !== null && !left && !trip?.rush && !offered.carried) mall()?.pass(eye + me.lift);
    if (!trip?.rush) settle(dt, indoors(), riding());
    floating(dt, up);
  };
  const gathered = (dt: number, room: Inside | null): void => {
    const walled = [...held(), ...inner(), ...raised()];
    const now = (decks.length + walled.length) * (past() ? -1 : 1);
    if (counted !== now) {
      counted = now;
      const there = past() ? decks.filter((d) => !younger(d)) : decks;
      sides.edges = Float32Array.from([...railsOf(there), ...endsOf(there), ...walled]);
    }
    walls = room
      ? [room]
      : roofed
        ? [sides, mall()?.outer]
        : [
            ...(down(me.x, me.y, (eye ?? 0) + me.lift) ? [] : around(blocks, CELL, me.x, me.y)),
            sides,
            ...cheeks(me.x, me.y),
            ...tall.near(me.x, me.y),
            mall()?.outer,
          ];
    const his = eye === null ? null : eye + me.lift,
      here = (p: { z?: number }): boolean => onHis(his, p.z);
    stems =
      room || me.lift > 3.5
        ? []
        : posts(me.x, me.y, BRANCHES + Math.hypot(m.vx, m.vy) * dt).filter((p) => onHis(his, p.z ?? foots(p.x, p.y)));
    boxes = room || me.lift > 1.6 ? [] : [...rides(), ...jets.solid()].filter(here);
    folk = riding() ? [...people()].filter(here) : [];
  };
  const lensed = (): void => {
    const on = world.get().camera === "photo";
    if (on === (left !== null) || eye === null) return;
    if (on) {
      if (indoors()) {
        world.set({ camera: "eyes" });
        return;
      }
      risen();
      const p = camera.position;
      left = { x: me.x, y: me.y, eye, lift: me.lift + hop, face: m.face, look: me.look, tilt: me.tilt };
      trip = null;
      hop = fall = low = 0;
      me.x = p.x;
      me.y = -p.z;
      eye = surface(me.x, me.y, p.y);
      me.lift = Math.max(0, p.y - brow() - eye);
      low = Math.min(lens.low, Math.max(0, brow() + eye - p.y));
      zoom = wanted = 50;
    } else if (left) {
      ({ x: me.x, y: me.y, look: me.look, tilt: me.tilt, lift: me.lift } = left);
      ({ eye, face: m.face } = left);
      left = null;
      low = 0;
    }
    m.vx = m.vy = m.lean = m.down = m.jolt = m.drift = m.due = 0;
    wrote = me.look;
    view.jump();
  };
  /** He has the big plane only while he sits in it: not on a ride, not indoors, not on a way, and not where or when there is none. */
  const seated = (): void => {
    const { fly, style } = world.get();
    if (!jet.now && fly === "jet") {
      if (cheat.on && sky.asks === "up" && !left && !indoors()) {
        sky.asks = null;
        me.lift = Math.max(me.lift, GIVEN);
        jets.given(me.look, me.lift);
      } else world.set({ fly: "arms" });
    }
    if (!jet.now || left) return;
    if (fly === "jet") sky.asks = null;
    if (fly === "jet" && !riding() && !indoors() && !trip && !rests && !fling && cityOf(style).engines) return;
    jets.drops(dry);
    aloft = flying = me.lift > ROOM;
  };
  /** Once in every flight he hears that he can jump. */
  const tells = (): void => {
    const up = jet.now ? !jet.run.down : flying;
    if (!up) {
      knows = false;
      return;
    }
    if (knows || left || drop || me.lift < opens.high * 1.5 || !jumps(world.get().fly, past())) return;
    knows = true;
    note({ symbol: "figure.fall", says: "Jump out", action: "arms" }, SAYS);
  };
  const step = (dt: number): void => {
    lensed();
    seated();
    tells();
    if (rests && (trip || fling)) rests = null;
    if (rests && (sky.asks || riding())) risen();
    offered.carried = rests?.seat.on !== undefined;
    if (sky.asks) asked();
    landed();
    narrow = !left && !trip?.rush && eye !== null && Boolean(mall()?.lane(me.x, me.y, eye + me.lift));
    stood(dt);
    const room = indoors(),
      ride = riding(),
      driven = input.read(still || hold.down);
    whip = ride && own(ride).whip ? whipped(whip, driven.walk[1], dt) : idle;
    const {
        walk: [side, pushed],
        look: [lookX, lookY],
        hurry: runs,
      } = driven,
      pad = input.device() === "pad",
      steers: Steers =
        jet.now && !left
          ? jet.run.craft === "rotor"
            ? "rotor"
            : "plane"
          : ride
            ? "ride"
            : flying && !drop && !left && !flyers[world.get().fly].buoy
              ? "air"
              : "feet",
      means = ride || jet.now || rests?.seat.on ? "drives" : "flies";
    trigger = meant(trigger, Math.abs(driven.up) > 0.05, means);
    const held2 = trigger === null || trigger === means ? driven.up : 0,
      {
        ahead,
        up,
        hurry: gas,
      } = pad ? geared(steers, pushed, held2, me.lift) : { ahead: pushed, up: held2, hurry: false },
      helpless =
        fling !== null ||
        small.sat !== null ||
        small.led !== null ||
        bound ||
        tricks.holds() ||
        emotes.stands() ||
        dwells() !== null,
      hurry = runs || whip.on || gas,
      going = Math.min(1, Math.hypot(ahead, side)),
      calm = left ? 0.35 + (0.5 * zoom) / 68 : (hold.now?.calm?.() ?? 1),
      x0 = me.x,
      y0 = me.y,
      z0 = (eye ?? 0) + me.lift;
    const [strays, nods] = hold.now && !steady() ? aims(glass.had(), uni.uT.value) : SURE,
      soon = 1 - Math.exp(-4 * dt),
      { hand } = crouched(),
      drags = (strays * hand - wavers.side) * soon,
      bobs = (nods * hand - wavers.up) * soon;
    if (spilt)
      spilt = fling ? slides(spilt, upAgain(fling), me, (x, y) => surface(x, y, (eye ?? 0) + me.lift + 1), dt) : null;
    if (taps !== null && !input.pushed("jump")) {
      if (ride && uni.uT.value - taps < TAP) bounds(TAPPED);
      taps = null;
    }
    const now = ride && !left && !trip && !m.down ? stunt(ride) : null,
      { began, end } = now ? tricks.step(dt, now) : {},
      deaf =
        tricks.now() !== null ||
        (now !== null && now.hop && now.air) ||
        (mute && Math.hypot(...input.stick("look")) > 0.3),
      wheel = tricks.row()?.holds;
    if (!now) tricks.stops();
    /** What needs more time goes up a little higher, if it begins while he still rises. */
    if (began?.up && fall > 0)
      fall = Math.max(fall, Math.min(fall + SPRINGS, Math.sqrt(2 * G * Math.max(0, began.up - me.lift + rest()))));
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
    wrote += drags;
    me.look += drags - (deaf ? 0 : lookX) * 1.9 * dt * calm;
    me.tilt = THREE.MathUtils.clamp(me.tilt + bobs + (deaf ? 0 : lookY) * 1.3 * dt * calm, -1.45, 1.45);
    quiet = lookX || (ride && hold.now?.aims()) || Math.abs(wrap(me.look - wrote)) > 1e-4 ? 0 : quiet + dt;
    boost = hurry && going > 0.8 && me.lift > 6 ? boost + dt : 0;
    gathered(dt, room);
    lowers(dt, hurry && going > 0.5);
    const drives = ride !== null && (own(ride).engine !== undefined || own(ride).motor === true);
    ace =
      jet.now && !left && !helpless
        ? aces.hands({
            side,
            along: pushed,
            look: lookY,
            trigger: held2,
            tilt: me.tilt,
            lift: me.lift,
            t: uni.uT.value,
          })
        : RESTS;
    const wish: Wish = helpless
        ? { hand: false, ahead: 0, side: 0, go: 0, brake: 0, hurry: false, look: me.look }
        : wheel
          ? {
              hand: false,
              ahead: 0,
              side: steered(glass.steers(side)),
              go: wheel.front ? 0 : 0.3,
              brake: wheel.brakes ?? 0,
              hurry,
              look: me.look,
            }
          : {
              hand: drives && input.hold("jump") > 0.5,
              ahead,
              side: ride
                ? steered(glass.steers(side))
                : jet.now
                  ? glass.steers(side)
                  : me.lift > LOW || left
                    ? side
                    : THREE.MathUtils.clamp(side + drifts(glass.had(), uni.uT.value) * going, -1, 1),
              go: Math.min(1, Math.max(0, ahead, drives && !pad ? 0 : up)),
              brake: Math.min(1, Math.max(0, -ahead, -up)),
              hurry,
              look: me.look,
            },
      speed = Math.hypot(m.vx, m.vy),
      most = ride
        ? Math.min(hurry ? Infinity : crowdPace(own(ride), m, me.x, me.y, folk), pulled(ride, wish, dt))
        : Infinity,
      n = dt ? steps(dt, speed, me.lift > LOW ? 1 : 0.3) : 0;
    /** Tagged by the undead it stays there until the round is over. */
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
    touches = [];
    stage = later(stage, going > 0.2, dt);
    const drove = rests?.seat.on;
    /** What he drives from a seat takes the same stick and triggers as a car, so walking does not let him down there. */
    if (drove?.steer !== undefined) drove.steer = side;
    if (drove?.wish !== undefined) drove.wish = THREE.MathUtils.clamp(ahead + (pad ? up : 0), -1, 1);
    if (rests)
      resting(
        dt,
        drove?.wish === undefined && (going > GETS || /** The same key rings there. */ (up > 0.1 && !drove?.rings)),
      );
    else
      for (let k = 0; k < n; k += 1) {
        wish.look = me.look;
        once(dt / n, wish, helpless ? 0 : up, most);
      }
    offered.within = rests !== null && rests.seat.on !== undefined && rests.way.foot === 1;
    offered.boards = rests !== null && rests.seat.on !== undefined && !rests.up && !offered.within;
    if (!n && !rests) settle(1, room, ride);
    const { held, felt } = bumped(against, touches, me, performance.now() / 1000);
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
        z: (eye ?? 0) + brow() + me.lift + own(ride).hover,
        tilt: me.tilt,
        shot: shotOf(ride),
      };
    if (felt) {
      rumble(felt.cause, felt.into / 12, felt.into / 6, 110);
      if (felt.into > KNOCKS) pains("crash", felt.into);
    }
    if (dt) {
      const k = 1 - Math.exp(-6.3 * dt),
        own = rests?.seat.on && rests.way.foot === 1 ? 0 : 1 / dt;
      vx += ((me.x - x0) * own - vx) * k;
      vy += ((me.y - y0) * own - vy) * k;
      rise += (((eye ?? 0) + me.lift - z0) / dt - rise) * k;
    }
    wrote = me.look;
    zoom += (wanted - zoom) * (1 - Math.exp(-3.5 * dt));
    const top = rests
        ? THREE.MathUtils.lerp(rests.low + brow(), rests.seat.z + SEATED, sunk(rests))
        : (eye ?? 0) +
          brow() * (1 - 0.55 * satAt(small.sat)) +
          me.lift +
          hop -
          low +
          (ride ? own(ride).hover : laced() ? rows.skates.hover : 0),
      up3 = !ride && (aloft || flew || trip !== null) && me.lift > LOW && Math.abs(me.lift - rest()) > 0.5,
      { camera: chosen } = world.get(),
      rush = trip?.rush,
      wide = rush ? run.full(rush) : 0,
      wreckage = dwells(),
      fallen = fling?.lies === Infinity && !wreckage,
      shot: Shot = left
        ? "photo"
        : blown !== null
          ? "fly"
          : wreckage
            ? wreckage.shot
            : fallen
              ? "down"
              : rush || hold.down || (rests?.seat.on && rests.way.foot === 1)
                ? chosen === "shoulder"
                  ? (rests?.seat.on?.camera ?? "eyes")
                  : "eyes"
                : chosen !== "shoulder" || room || mall()?.close(me.x, me.y)
                  ? "eyes"
                  : flying || up3
                    ? "fly"
                    : ride
                      ? shotOf(ride)
                      : fling?.thrown
                        ? "thrown"
                        : "walk",
      /** Thrown, his body is where the physics has it: the view goes with his chest until he stands again. */ body =
        fling?.thrown ? tumbling.his.now() : null,
      inside = body && shot === "eyes" && !fallen ? body.eyes : null,
      home = upAgain(fling),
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
    const {
        back,
        up: over,
        feels,
      } = blown !== null
        ? { ...flyers.jet, back: 58, up: 13 }
        : drop
          ? drop.act === "falls"
            ? SKY
            : HANGS
          : jet.now
            ? { ...flyers.jet, back: JETS[jet.now.kind].view[0], up: JETS[jet.now.kind].view[1] }
            : flyers[world.get().fly],
      slow = 1 - Math.exp(-4 * dt),
      quick = jet.now && jet.run.craft === "fighter" ? Math.abs(jet.run.v) : Math.hypot(m.vx, m.vy),
      fast = THREE.MathUtils.smoothstep(quick, 8, 110) * feels;
    /** The view stays behind when he shoots off, and comes close again when he brakes. */
    if (dt)
      surge +=
        (THREE.MathUtils.clamp(((quick - paced) / dt) * 0.05, -0.9, 2.2) * feels - surge) * (1 - Math.exp(-3 * dt));
    paced = quick;
    seat.back += (back + surge + quick * 0.045 * (1 - feels) - seat.back) * slow;
    seat.up +=
      (over +
        THREE.MathUtils.smoothstep(quick, 6, 40) * 0.85 * feels -
        THREE.MathUtils.clamp(rise * 0.06, -0.7, 1.3) * feels -
        seat.up) *
      slow;
    seat.wide += (shots.fly.wide + surge * 2.5 + fast * 9 - seat.wide) * slow;
    sky.other = drop !== null || jet.now !== null || blown !== null;
    sky.up = flying || up3 || soars || stage?.act === "lands" || (stage !== null && rises !== null);
    const round =
        rests || fallen || body || view.swung() ? [0, 1, 2, 3].map((k) => me.look + (k * Math.PI) / 2) : [me.look],
      reaches =
        shot === "eyes" || shot === "photo"
          ? near
          : [
              wallsNear(walls, me.x, me.y, top),
              ...round.map((a) => wallsNear(walls, me.x - Math.cos(a) * 4, me.y - Math.sin(a) * 4, top)),
            ].flat();
    const lies = flat(fling);
    /** His own eyes are in the cockpit or behind the windshield, far ahead of the middle of what he drives, higher than on his feet and on the left of the cab. */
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
    /** On his feet his eyes go with his steps, unless he asked the system for less movement. */
    const { up: bob, left: aside } = shot === "eyes" && !ride && !rush && !rests && !steady() ? eyes.sway : LEVEL,
      gives = springs(dt, leaps(), !left && !ride && !trip && !rests && !fling && !flying && !aloft && !stage);
    if (dt) settles(squat, left ? 0 : Math.hypot(vx, vy), dt);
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
          dips(stage) * (shot === "eyes" ? 1 : 0.3) -
          bows() * (shot === "eyes" ? 1 : crouch.behind),
        look: me.look + (fallen && fling ? fling.t * 0.12 : 0),
        tilt: (fallen ? -0.95 : (wreckage?.tilt ?? sees.tilt)) + sways(39) * blast.quake.tilts,
        lean: shot === "eyes" ? m.lean + (body ? 0 : lies * 0.9) : m.lean,
        speed: quick,
        shot,
        turns: sees.turns,
        zoom: left ? zoom : null,
        wide,
        rolls: (steady() || left ? 0 : leans(glass.had(), uni.uT.value)) + heads.leans + sees.rolls,
        sits: (rests !== null && !rests.up) || fallen || body !== null,
        aims: see("hand") !== "empty",
        own: shot === "fly" ? seat : null,
        far: behind.far,
      },
      {
        walls: reaches,
        sides: shot === "eyes" || shot === "photo" ? [] : flanks(boxes, me.x, me.y, eye ?? 0),
        ground: (x, y) => surface(x, y, top),
        posts: stems,
        lid: (x, y) => lidAt(x, y, top) ?? roofAt(x, y, top),
      },
    );
    jet.inside = shot === "eyes" && view.away() < CABIN;
    uni.uClear.value.set(me.x, top, -me.y, view.clear());
    uni.uMe.value.set(me.x, me.y, top);
    camera.updateMatrixWorld();
  };
  /** Something of the street gave way before him or held: this share of his speed is left, and his ride shows what it lost. */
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
  /** Another car pushes his: it slides that way and turns, and he has to catch it. */
  const pushed = (vx: number, vy: number, spin: number): void => {
    if (!riding()) return;
    const much = Math.hypot(vx, vy);
    shoved(m, twist, { vx, vy, spin });
    m.jolt = Math.max(m.jolt, Math.min(0.45, much / 14));
    rumble("post", Math.min(1, 0.2 + much / 6), Math.min(1, much / 5), 120);
  };
  /** Something heavier has met him: up he goes, that way. What has a shape of its own in the physics throws him by itself, everything else by this blow. */
  const throws = (
    sx: number,
    sy: number,
    up: number,
    lies?: number,
    shaped = false,
    /** Nothing met him: that fast he goes already, and only his feet are held back. */ trips = false,
  ): boolean => {
    if (young()) {
      if (left || riding()) return false;
      small.sat ??= 0;
      trip = null;
      hop = leap = 0;
      m.vx = m.vy = 0;
      return true;
    }
    /** Half way up he falls again from how he is then: whoever draws him begins there. */
    const again = lies !== undefined && fling?.up === true;
    if (lies !== undefined && fling && !again) {
      fling.lies = lies;
      return true;
    }
    if (left || (fling && !again) || riding() || (lies === undefined && me.lift > LOW)) return false;
    risen();
    trip = null;
    /** The physics knows the street and no floor of a house. */
    fling = {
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
    aloft = flying = false;
    m.vx = sx;
    m.vy = sy;
    hop = Math.max(hop, 0.01);
    leap = up;
    rumble("tip", 1, 1, 380);
    return true;
  };
  /** Off the ground on his own legs: how fast he rises, how high he is over what is below, and whether he meant to. */
  const leaps = (): Air | null => {
    if (
      left ||
      trip ||
      rests ||
      fling ||
      flying ||
      flew ||
      aloft ||
      riding() ||
      (stage && stage.act !== "lands") ||
      drop
    )
      return null;
    const over = me.lift - rest(),
      falls = over > 0.02;
    return hop || falls ? { up: (hop ? leap : 0) + (falls ? fall : 0), over: hop + Math.max(0, over), jumped } : null;
  };
  const pose = () => ({
    /** The map or a click takes him somewhere: he does not drive himself. */ trips: trip !== null,
    /** A child that sits on the ground, from 0 to 1, or is led by the hand. */ sat: satAt(small.sat),
    led: small.led,
    /** What a toddler does with its powers. */ power: {
      floats: !left && aloft && balloon(),
      holds: powers.holds,
      ...sneezing(powers.sneeze),
    },
    squat: left ? UPRIGHT : squat,
    air: leaps(),
    flat: flat(fling),
    /** Thrown, and how far he has got up again. */ flung: fling?.thrown ?? null,
    gets: upAgain(fling),
    way: fling?.way ?? 0,
    x: left?.x ?? me.x,
    y: left?.y ?? me.y,
    z: left ? left.eye + left.lift : (eye ?? 0) + me.lift + hop,
    face: left?.face ?? m.face,
    lean: m.lean,
    down: m.down,
    jolt: m.jolt,
    drift: m.drift,
    /** How fast he scrapes along a wall. */ grinds: Math.max(0, ...touches.map((c) => c.along)),
    beat: m.beat,
    stop: m.stop,
    on: footing,
    bend: m.bend,
    joint: taken.now?.joint,
    line,
    under: (x: number, y: number) => surface(x, y, (eye ?? 0) + me.lift + 1),
    ride: left ? null : riding(),
    trick: left ? null : tricks.now(),
    /** What he fell off, by itself in the street. */ lost: left ? null : spilt,
    laced: laced(),
    speed: left ? 0 : Math.hypot(vx, vy),
    goes: left ? { x: 0, y: 0 } : { x: vx, y: vy },
    ahead: m.vx * Math.cos(m.face) + m.vy * Math.sin(m.face),
    high: !left && me.lift - rest() > LOW,
    /** His feet are on the street, a deck or a roof. */ stands:
      !left && !flying && !aloft && me.lift - rest() < STEP.down,
    rise: left ? 0 : rise,
    drop: left ? null : drop,
    fly: (!left && balloon() && !drop
      ? null
      : drop && !left
        ? "arms"
        : flying
          ? world.get().fly
          : ((sky.up && (flew || aloft || trip)) || (stage && (flew || stage.act !== "lands"))) && !left
            ? "arms"
            : null) as Fly | null,
    stage: left ? null : stage,
    /** On a seat: how far down he is, the floor under it and how high it is over that. */ sits:
      rests && !left && (!rests.seat.on || sunk(rests) > 0)
        ? {
            down: sunk(rests),
            low: rests.low,
            z: THREE.MathUtils.lerp(rests.low, rests.seat.z, sunk(rests)),
            high: rests.seat.high ?? rests.seat.z - rests.low,
          }
        : null,
    falls: sky.up && !flying && !stage && !trip && !left && !drop,
    far: left ? Math.hypot(me.x - left.x, me.y - left.y) : view.away(),
    /** Where he looks from, in the scene. */ eyes: left ? null : camera.position,
    known: eye !== null && blown === null,
  });
  return {
    /** Walls and rails around him, as they stop him. */ walls: () => walls,
    sit,
    getsOff,
    seated: () => rests !== null,
    aboard: () => (rests && !rests.up ? (rests.seat.on ?? null) : null),
    stands: () => rests?.seat.on?.stands === true,
    onIce: () => me.lift < 1 && !left && onIce(me.x, me.y),
    enter,
    leave,
    put,
    drowned,
    turn: (face: number) => {
      m.face = me.look = wrote = face;
      m.vx = m.vy = 0;
    },
    throws,
    pushed,
    rams,
    /** He may look round, and that is all. */ /** Somebody puts him somewhere and may hold him there. No way he was on goes on. */ binds:
      (on: boolean) => {
        bound = on;
        trip = landing = rests = null;
      },
    rises: () => {
      if (fling) stands(fling);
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
    zoom: (k: number) => {
      wanted = THREE.MathUtils.clamp(wanted * k, lens.longest, lens.widest);
    },
    trip: () => trip,
    rush: () => {
      const r = trip?.rush;
      return r
        ? { much: run.full(r), aside: wrap(r.way - me.look), speed: r.speed, ready: r.ready, way: r.ride }
        : null;
    },
    /** How much the air blurs past the edge of the picture, or what he drank, from 0 to 1. */ gusts: () =>
      Math.max(
        steady() || left ? 0 : softens(glass.had()),
        flying ? 0.32 * flyers[world.get().fly].feels * THREE.MathUtils.smoothstep(Math.hypot(m.vx, m.vy), 55, 110) : 0,
      ),
    streets: run.known,
    eye: () => eye,
    train: () => {
      const on = left ? null : riding(),
        { team } = on ? own(on) : {};
      return team
        ? pairs({ x: me.x, y: me.y, face: m.face }, m.bend, team, line).map((b) => ({
            ...b,
            z: (eye ?? 0) + me.lift,
            v: Math.hypot(m.vx, m.vy),
          }))
        : [];
    },
    stand: (z: number | null) => {
      eye = z;
      planted = z === null ? [me.x, me.y] : null;
    },
    speed: () => (jet.now && !jet.run.down && jet.run.craft !== "rotor" ? Math.abs(jet.run.v) : Math.hypot(m.vx, m.vy)),
    drift: (): [number, number] => [vx, vy],
  };
};
