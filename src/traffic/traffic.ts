import { cityOf } from "../cities/city";
import { emptied } from "../loads/bed.ts";
import { young } from "../you/who";
import { ram } from "../taking/ram.ts";
import * as THREE from "three";
import { quality } from "../detail/settings";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { alarm } from "./alarm.ts";
import { beacons } from "../sky/beacons";
import { cellOf, cells } from "../core/cells";
import { lots, me, uni } from "../core/core";
import { type Motion, pitch, start, steer as wheelTurn, sway, travel } from "../people/motion";
import { beat, lamp, side } from "../furniture/phases";
import { type Gear, geared, lever, still, tremble } from "./crawler.ts";
import { berth, due, hold } from "./plough";
import { plume } from "./plume";
import type { Model, Row } from "../placed/rows";
import { beside, drives, trimmed } from "../road/roads";
import {
  allowed,
  apart,
  boxes,
  exit,
  type Turn,
  turning,
  type Gate,
  mark,
  type Mover,
  nextGate,
  pocket,
  seek,
  settle,
  spotOn,
  TAPER,
  traced,
} from "../road/junction";
import type { Loose } from "../people/bolt.ts";
import { alongOf, type Round } from "../people/berth.ts";
import type { Shy } from "../people/beside";
import * as steer from "./steer";
import { homeward } from "../crash/line.ts";
import crashes from "../crash/cars.json" with { type: "json" };
import type { Slides } from "../crash/cars.ts";
import { type Motion as Driven, parked as standing } from "../player/move.ts";
import type { Harm } from "../harm/harm.ts";
import { type Standing, standsIn } from "../harm/standing";
import { heft } from "./weight";
import { happen } from "../core/happens";
import { horns } from "../street/horns";
import { fault, follows, hurry, late, manners } from "../street/manners.ts";
import type { On } from "../street/tickets.ts";
import { barred } from "../street/barred.ts";
import { isStall, marketStreets } from "../street/market.ts";
import { ASIDES, besides, frets, hurries, queued as behind, tired } from "../street/temper.ts";
import {
  calm as unshaken,
  type Can,
  drives as shaken,
  type Fleet as Scared,
  halts,
  type Nerve,
  next as feels,
} from "../street/nerve.ts";
import { paceAt, type Pose, round } from "../street/round.ts";
import { kerbs } from "../street/kerb.ts";
import { HELD, housed, stood as standsOn } from "../street/parking";
import { signals } from "../street/signals";
import { type Rider, riders as crowd } from "./riders";
import { footed } from "../old/drawn.ts";
import { heeds, rounds } from "../street/heed.ts";
import { type Team, teams } from "../old/teams";
import { unbuilt } from "../bridge/decks";
import { footing } from "../people/footing";
import { crowdDay, shutToday } from "../events/mass/areas";
import { bygone } from "../old/bygone";
import { past } from "../core/past";
import rules from "./traffic.json";
import type { Box } from "../transit/sight";
import { drive, garage, packed, type Vehicle, type Yard } from "./wheels";
import { buses as school, cabs, day, much } from "../day";
import { dressed } from "../taking/livery.ts";
import { bendy, jointInk, rearOf } from "../transit/joint";
import { busModels } from "../transit/take";
import { type Leg, lampsOf, leads, nearest, rescue } from "../street/rescue.ts";
import { hailed, hails, NODS } from "../seats/hail.ts";
import { offered } from "../seats/places.ts";
import { layers, world as settings } from "../core/world";
import {
  collection,
  collectionHour,
  collectionPace,
  type Collection,
  workLights,
  workModel,
  works,
  WORKS_LIST,
  workWay,
  type WorkModel,
} from "../street/works";

interface Way {
  ends: [number, number];
  lanes: [forth: number, back: number];
  wide: number;
  pace: number;
  rank: number;
  up: boolean;
  bike: number;
  at: number[];
  far: number[];
  long: number /** Did its street not exist in 1893? Null until the streets of that year are known. */;
  later: boolean | null /** Is it not there in the 1890s? Null until somebody asks. */;
  unbuilt: boolean | null /** Does the crowd of a feast day stand there? Unknown until somebody asks on that day. */;
  shut?: boolean;
}
type Fleet = "cars" | "bikes" | "buses" | "ploughs" | "carts";
interface Rule {
  accelerate: number;
  brake: number;
  gap: number;
  headway: number;
  pace?: number;
  turn?: number;
}
interface Crew {
  route: [way: number, forth: boolean][];
  gang: Ride[];
}
interface Path {
  at: number[];
  up: number[];
  far: number[];
  pace: number[];
}
/** A car that is no longer on a road: where it is and how it is turned, in scene metres. */
interface Sunk {
  at: THREE.Vector3;
  turn: THREE.Quaternion;
  gone: boolean;
}
export interface Ride {
  collection?: Collection;
  sunk?: Sunk /** He left it here: it is not cleared away with the rest. */;
  kept?: boolean;
  harm?: Harm /** When he last was on his way onto it, how long it has waited for him, and how it climbs. */;
  calls?: number;
  waited?: number /** Its driver has seen him. */;
  nods?: boolean /** When its driver last flashed the lights at him. */;
  blinks?: number /** Until when he goes on faster, because somebody behind him honked. */;
  urged?: number /** Stopped at the side: by a patrol car, as that patrol car, or after a bump. */;
  halt?: {
    until: number;
    as: "stopped" | "patrol" | "bumped" | "aside" | "called";
  } /** Somebody needs it: the streets that lead there, the place, how far before the end of the last street it stops, and whether it is there. */;
  call?: {
    route: readonly Leg[];
    x: number;
    y: number;
    stops: number;
    rest: number | null /** For how long it has not come on. */;
    held: number;
    there: boolean;
  } /** The car a patrol follows. */;
  after?: Ride /** Somebody else drives it, off every lane: the police in a chase. */;
  free?: Free /** Until then its roof lights are on, for him. */;
  wails?: number /** He was stopped once and minds his speed. */;
  meek?: boolean /** Until then he looks at his phone and not at the road. */;
  blind?: number;
  rise?: number;
  fleet: Fleet;
  kind: number;
  path: Path;
  s: number;
  v: number;
  way: number;
  forth: boolean;
  lane: number;
  paint: THREE.Color;
  front: number;
  rear: number;
  wide: number;
  tall: number;
  model: string;
  gap: number;
  lead: number;
  wait: number;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  move: Motion;
  rider: Rider | null /** The horse before it and its driver. */;
  team?: Team;
  draw: number;
  look: number;
  yard: Yard | null;
  crew: Crew | null;
  gear?: Gear;
  leg: number;
  file: number;
  off: number;
  slide: number;
  goal: number;
  calm: number;
  peek: number;
  turned: number;
  rang: number;
  gates: Gate[];
  seen: number;
  by: unknown;
  legs: { key: number; lane: number; end: number }[];
  own: number;
  nerve: Nerve /** Turning round in the street: the way, and how far along it. */;
  turn: Turning | null /** Metres to the left of its lane, to get past something that stands there. */;
  over: number /** The driver is gone, the door is open. */;
  left: boolean;
  open: number /** Whether its driver has seen him: since when he is in the way, and how long the foot takes to the brake. */;
  eyes?: { since: number; last: number; slow: number; honks: boolean };
  him?: boolean /** What stands before it has nobody at the wheel. */;
  stuck?: boolean /** Somebody drove into it: it slides aside and stands for a while. */;
  hit?: {
    until: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
  } /** It stands where a crash has left it, until its driver finds a way back to its line. */;
  lost?: boolean;
}
/** Where a car is that drives by itself, and how it moves. */
export interface Free {
  x: number;
  y: number;
  m: Driven;
}
interface Turning {
  way: Pose[];
  k: number;
  to: number;
  forth: boolean;
  line: number[] /** Back to its own line after a crash: where on that it ends, and it takes its time. */;
  home?: number;
}
interface Post {
  x: number;
  y: number;
  r: number /** How it moves, when it does. */;
  vx?: number;
  vy?: number;
}
const NOWHERE: readonly Post[] = [],
  GIVES = 1.2;
/** How long a carriage waits for him, how straight he looks at it, how far to the side he may stand, from where on it forgets him, how hard it brakes for him, and which point of it stops beside him, ahead of its hind axle. */
const WAITED = 6,
  SEES = 0.9,
  KERB = 9,
  FORGETS = 32,
  EASY = 1.3,
  HALTS = 0.5;
export interface Taken {
  /** Which one of all it was: by this its driver is known. */ own: number;
  harm?: Harm;
  model: string;
  paint: string;
  x: number;
  y: number;
  z: number;
  face: number;
  rider: string /** Who sat on a carriage. */;
  people: string[] /** The carriage itself with its horse, to be put back where he leaves it. */;
  wagon?: Ride;
}
export interface Parked {
  joint?: number;
  tail?: Standing;
  driver?: number;
  harm?: Harm;
  model: string;
  paint: string;
  x: number;
  y: number;
  z: number;
  face: number;
  kind: number;
  draw: number;
  yard: Yard /** It lies where somebody dropped it. */;
  lies?: boolean /** A truck without its load. */;
  bare?: boolean /** What a car is for bullets and blows; a bike has none. */;
  car?: Standing;
}
/** One round piece of what stands or moves in the street. */
interface Disc {
  x: number;
  y: number;
  z: number;
  r: number;
  who: Ride | Box | null;
  walks: Walker | null;
  stuck: boolean;
  him: boolean;
}
interface His {
  joint?: number;
  face: number;
  front: number;
  rear: number;
  wide: number;
  serves: boolean /** The stop sign of his school bus is out and shuts so many metres of the road on its left. */;
  halts?: number;
}
interface Walker {
  x: number;
  y: number;
  z: number;
  kind?: number;
  shy?: Shy;
}
interface Ground {
  solid: (x: number, y: number) => boolean;
  posts: (x: number, y: number, room: number) => { x: number; y: number; r: number }[];
  height: (x: number, y: number) => number | null;
  deck: (x: number, y: number) => number | null;
  people: () => Walker[];
  buses?: () => Box[] /** What he drives, as long and wide as it is, and whether it serves: then nobody honks at it. */;
  his?: () => His | null /** What fell off a truck, as circles. */;
  loose?: () => readonly {
    x: number;
    y: number;
    z: number;
    r: number;
    stuck: boolean;
  }[] /** Who drives this one, by name. */;
  drives?: (r: Ride) => string | null /** Somebody gets off and is a walker from now on. */;
  alight?: (
    id: string,
    at: { x: number; y: number; z: number; face: number },
    from: { x: number; y: number },
    model: string,
  ) => void;
  swept?: (who: object, x: number, y: number, dx: number, dy: number, wide: number, when: number) => void;
}
const /** A car that a crash has left across the road goes when he is so far off and does not see it. */ STAYS = 90,
  /** After a crash it may stand so close to another that it touches it. */ TOUCHES = 0.85,
  REACH = 300,
  NEAR = 55,
  GRID = 64,
  CELL = 5,
  MOST = 220,
  AHEAD = 42,
  WHOLE = 180,
  SPARE = 2.4,
  FULL = 3,
  THICK = 0.3,
  WEARY = 60,
  BERTH = 0.5,
  ROOM = 0.15,
  LEANS = 0.1,
  STEERED = 0.35,
  TIGHT = 6,
  TRUCK = 1.35,
  LANES = 8,
  LIES = 1.36,
  PASS = 3.1,
  ROOMY = 2,
  /** How fast one pulls out round something, until it is so far to the side. */ CREEPS = 1.8,
  /** And how fast it rolls forward meanwhile: he stands two metres ahead. */ NOSES = 0.7,
  /** The room it leaves between them as it creeps past him. */ BESIDE = 0.3,
  EDGES = 0.9,
  /** The lamps of a machine that nobody sits in are out. */ DARK = 2,
  SHY = 2.2,
  SLAMS = 7.5,
  PANIC = 4.2,
  LITTER = 60,
  NEWS = 90,
  FALLS = 1.5,
  BACK = 10,
  FORE = 80,
  BLINKS = 0.9,
  JAM = 5,
  /** So many metres before the place it begins to brake. */ SLOWS = 48,
  /** Places to start from that are in the middle of a junction. */ TRIED = 8;
/** A place on a path. Hundreds are asked for in every frame, so `spot` fills the one it is given. */
interface Spot {
  k: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  up: boolean;
  pace: number;
}
/** Cars on duty, with their share among the kinds and their own paint. */
const duty: Record<string, { share: number; paint: string } | undefined> = rules.cars.duty,
  onDuty = () => Object.fromEntries(Object.entries(rules.cars.duty).map(([id, { share }]) => [id, share]));
/** Bikes lean on their stand, everything with an engine stands by itself. */
const isMotor = (v: Vehicle): boolean => !v.id.startsWith("bike-"),
  HANDLE = 0.45;
/** The ground a standing ride takes up, as circles along it. */
const roundsOf = (x: number, y: number, face: number, v: Vehicle): Post[] =>
  isMotor(v) ? rowOf(x, y, face, v) : [{ x, y, r: HANDLE }];
/** Something long as a row of circles from its tail to its nose. */
const rowOf = (x: number, y: number, face: number, v: { front: number; rear: number; wide: number }): Post[] => {
  const r = v.wide / 2,
    out: Post[] = [];
  for (
    let d = v.rear + r;
    d <= v.front - r + 0.01;
    d += (v.front - v.rear - 2 * r) / Math.max(1, Math.ceil((v.front - v.rear - 2 * r) / r))
  )
    out.push({ x: x + Math.cos(face) * d, y: y + Math.sin(face) * d, r });
  return out;
};
const blank = (): Spot => ({ k: 1, x: 0, y: 0, dx: 0, dy: 0, up: false, pace: 0 });
const lane = (w: Way, forth: boolean, n: number, bike: boolean) => {
  const [f, b] = w.lanes,
    total = (f + b) * w.wide,
    [mine, other] = forth ? [f, b] : [b, f];
  return bike
    ? w.bike === 2
      ? w.wide / 2
      : total / 2 - BERTH
    : (Math.min(n, mine - 1) + 0.5 + other) * w.wide -
        total / 2 -
        (w.bike === 1 && n >= mine - 1 ? Math.max(0, Math.min(BERTH, w.wide / 2 - TRUCK)) : 0);
};
/** A way of today that the 1890s do not have: over a later bridge, or where no road was. */
const ONE = new THREE.Vector3(1, 1, 1),
  ALONG = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
const lost = (w: Way): boolean =>
  (w.later ??= bygone.net && !bygone.net.stood(w.at)) ||
  (w.unbuilt ??=
    w.up &&
    [0.25, 0.5, 0.75].some((t) => {
      const k = Math.min(w.far.length - 2, Math.max(0, w.far.findIndex((s) => s > w.long * t) - 1)),
        q = (w.long * t - w.far[k]) / (w.far[k + 1] - w.far[k] || 1);
      return unbuilt(
        w.at[k * 2] + (w.at[k * 2 + 2] - w.at[k * 2]) * q,
        w.at[k * 2 + 1] + (w.at[k * 2 + 3] - w.at[k * 2 + 1]) * q,
      );
    }));
/** A street where the crowd of a feast day stands. */
const closed = (w: Way): boolean =>
  (w.shut ??= [0.2, 0.5, 0.8].some((t) => {
    const k = Math.min(w.far.length - 2, Math.max(0, w.far.findIndex((s) => s > w.long * t) - 1)),
      q = (w.long * t - w.far[k]) / (w.far[k + 1] - w.far[k] || 1);
    return shutToday(
      w.at[k * 2] + (w.at[k * 2 + 2] - w.at[k * 2]) * q,
      w.at[k * 2 + 1] + (w.at[k * 2 + 3] - w.at[k * 2 + 1]) * q,
    );
  }));
const chosen = <T extends string>(table: Record<T, number>, toss: number): T => {
  const all = Object.entries(table) as [T, number][];
  let left = toss * all.reduce((a, [, n]) => a + n, 0);
  for (const [k, n] of all) {
    left -= n;
    if (left <= 0) return k;
  }
  return all[0][0];
};

const spread = async <T>(work: Generator<void, T>): Promise<T> => {
  for (let t = performance.now(); ; ) {
    const step = work.next();
    if (step.done) return step.value;
    if (performance.now() - t > 5) {
      await new Promise((go) => {
        setTimeout(go);
      });
      t = performance.now();
    }
  }
};
export const traffic = async (scene: THREE.Scene, world: Ground) => {
  const json = <T>(url: string) =>
    fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${url} ${r.status}`);
      return r.json() as Promise<T>;
    });
  const [net, riders, ...lists] = await Promise.all([
      drives(),
      crowd(scene),
      ...["index", "school-1", "police-1", "rescue-1", WORKS_LIST, "bikes-2", "helmets", "motorcycle-1"].map((name) =>
        json<Vehicle[]>(`/models/rides/${name}.json?3`),
      ),
    ]),
    list = [...lists.flat(), ...busModels];
  const chance = lots(Math.floor(Math.random() * 1e9) + 3),
    arms = new Map<number, number[]>(),
    near = new Map<string, Set<number>>(),
    signs = new Map<number, number[]>();
  const ways: Way[] = net.ways.map(([a, b, f, back, wide, kmh, rank, up, bike, ...at], me2) => {
    const far = [0];
    for (let k = 2; k < at.length; k += 2)
      far.push(far[far.length - 1] + Math.hypot(at[k] - at[k - 2], at[k + 1] - at[k - 1]));
    for (const e of [a, b]) arms.set(e, [...(arms.get(e) ?? []), me2]);
    for (let k = 1; k < far.length; k += 1)
      for (let s = far[k - 1]; s <= far[k]; s += 24) {
        const t = (s - far[k - 1]) / (far[k] - far[k - 1] || 1),
          cell = `${Math.floor((at[k * 2 - 2] + (at[k * 2] - at[k * 2 - 2]) * t) / GRID)},${Math.floor((at[k * 2 - 1] + (at[k * 2 + 1] - at[k * 2 - 1]) * t) / GRID)}`;
        near.set(cell, (near.get(cell) ?? new Set()).add(me2));
      }
    return {
      ends: [a, b],
      lanes: [f, back],
      wide,
      pace: kmh / 3.6,
      rank,
      up: up === 1,
      bike,
      at,
      far,
      long: far[far.length - 1],
      unbuilt: null,
      later: null,
    };
  });
  net.lights.forEach(([x, y, r], k) => {
    for (let i = Math.floor((x - r) / GRID); i <= Math.floor((x + r) / GRID); i += 1)
      for (let j = Math.floor((y - r) / GRID); j <= Math.floor((y + r) / GRID); j += 1)
        signs.set(cellOf(i, j), [...(signs.get(cellOf(i, j)) ?? []), k]);
  });
  const crossings = boxes(ways, net.trim, net.lights, await spread(seek(ways, net.trim)));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const street = await garage(scene, loader, list, MOST, false),
    warns = signals(scene),
    noise = horns(),
    flashes = beacons(scene),
    throws = plume(scene, 24);
  let feast = false,
    bumped = -99,
    jammed = -99,
    depot: Yard | null = null,
    asked = false,
    wished = false,
    fresh = 160,
    stable: { yard: Yard; drives: Awaited<ReturnType<typeof teams>> } | null = null,
    harnessed = false;
  const beam = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -12,
      uniforms: { uNight: uni.uNight },
      vertexShader:
        "varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
      fragmentShader:
        "uniform float uNight; varying vec2 p; void main() { float along = p.y + 0.5, side = abs(p.x) * 2.0; float a = smoothstep(0.0, 0.12, along) * pow(1.0 - along, 1.6) * smoothstep(1.0, 0.1, side / (0.45 + 0.55 * along)); gl_FragColor = vec4(vec3(1.0, 0.88, 0.70) * a * 0.42 * uNight, 1.0); }",
    }),
    MOST,
  );
  beam.frustumCulled = false;
  beam.renderOrder = 12;
  scene.add(beam);
  const rides: Ride[] = [],
    parked: Parked[] = [],
    discs = cells(CELL, (): Disc => ({ x: 0, y: 0, z: 0, r: 0, who: null, walks: null, him: false, stuck: false }));
  const lay = (
    x: number,
    y: number,
    z: number,
    r: number,
    who: Ride | Box | null,
    walks: Walker | null = null,
    him = false,
    stuck = false,
  ) => {
    const d = discs.add(x, y);
    d.x = x;
    d.y = y;
    d.z = z;
    d.r = r;
    d.who = who;
    d.walks = walks;
    d.him = him;
    d.stuck = stuck;
  };
  const push = (p: Path, x: number, y: number, up: number, pace: number) => {
    const n = p.far.length;
    if (n) {
      const d = Math.hypot(x - p.at[n * 2 - 2], y - p.at[n * 2 - 1]);
      if (d < 0.05) return;
      p.far.push(p.far[n - 1] + d);
    } else p.far.push(0);
    p.at.push(x, y);
    p.up.push(up);
    p.pace.push(pace);
  };
  const track = (w: Way, forth: boolean, n: number, bike: boolean) => {
    const line: number[] = [];
    if (forth) line.push(...w.at);
    else for (let k = w.at.length - 2; k >= 0; k -= 2) line.push(w.at[k], w.at[k + 1]);
    const ends = forth ? w.ends : [w.ends[1], w.ends[0]];
    return trimmed(beside(line, lane(w, forth, n, bike)), net.trim[ends[0]], net.trim[ends[1]]);
  };
  const join = (p: Path, line: number[], w: Way, { pace: top = Infinity, turn: bendy = top }: Rule) => {
    const n = p.far.length,
      pace = Math.min(w.pace, top),
      up = w.up ? 1 : 0;
    let first = 0;
    if (n > 1) {
      const ax = p.at[n * 2 - 2],
        ay = p.at[n * 2 - 1],
        bx = line[0],
        by = line[1],
        ux = ax - p.at[n * 2 - 4],
        uy = ay - p.at[n * 2 - 3],
        vx = line[2] - bx,
        vy = line[3] - by,
        lu = Math.hypot(ux, uy) || 1,
        lv = Math.hypot(vx, vy) || 1,
        bend = (ux * vy - uy * vx) / lu / lv,
        gap = Math.hypot(bx - ax, by - ay);
      if (gap <= 0.6) first = 2;
      else {
        const t = Math.abs(bend) > 0.2 ? ((bx - ax) * vy - (by - ay) * vx) / (ux * vy - uy * vx) : -1,
          cx = t > 0 && t * lu < gap * 1.6 ? ax + ux * t : (ax + bx) / 2,
          cy = t > 0 && t * lu < gap * 1.6 ? ay + uy * t : (ay + by) / 2,
          steps = Math.max(2, Math.ceil(gap / 1.6)),
          turn = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / lu / lv))),
          slow = turn > 0.35 ? bendy : pace;
        for (let k = 1; k < steps; k += 1) {
          const f = k / steps,
            g = 1 - f;
          push(p, g * g * ax + 2 * g * f * cx + f * f * bx, g * g * ay + 2 * g * f * cy + f * f * by, up, slow);
        }
      }
    }
    for (let k = first; k < line.length; k += 2) push(p, line[k], line[k + 1], up, pace);
  };
  const long = (line: number[]) => {
    let l = 0;
    for (let k = 2; k < line.length; k += 2) l += Math.hypot(line[k] - line[k - 2], line[k + 1] - line[k - 1]);
    return l;
  };
  const shorten = (p: Path, least: number) => {
    const goal = Math.max(least, p.far[p.far.length - 1] - TAPER);
    if (goal >= p.far[p.far.length - 1] - 0.1) return;
    const at = spot(p, goal);
    p.at.length = at.k * 2;
    p.up.length = p.pace.length = p.far.length = at.k;
    push(p, at.x, at.y, at.up ? 1 : 0, at.pace);
  };
  const stops = (who: Ride): boolean => {
    const g = nextGate(who);
    return g !== undefined && g.a - who.s - who.front < 5;
  };
  let stalled = new Set<number>();
  const emptyMarket = (): void => {
    if (!past() && !me.dream)
      for (let k = rides.length - 1; k >= 0; k -= 1) if (stalled.has(rides[k].way) && !rides[k].call) gone(k);
  };
  Promise.all([import("../placed/rows.json"), import("../placed/models.json"), import("../placed/rows")])
    .then(([rows, models, { postsOf }]) => {
      stalled = marketStreets(
        ways,
        (rows.default as Row[])
          .filter(isStall)
          .map((r) => postsOf(r, (models.default as unknown as Record<string, Model>)[r.model])),
      );
      emptyMarket();
    })
    .catch((e) => {
      console.warn("no market streets", String(e));
    });
  const back = new Map<string, number>(),
    load = new Float32Array(ways.length * 2),
    queued = new Float32Array(ways.length * 2 * LANES),
    crammed = (way: number, forth: boolean): number =>
      load[way * 2 + Number(forth)] / Math.max(20, ways[way].long * ways[way].lanes[forth ? 0 : 1]);
  const count = (key: number, n: number, long: number): void => {
    load[key] += long;
    queued[key * LANES + Math.min(n, LANES - 1)] += long;
  };
  const painted = new Map((net.turns ?? []).map(([way, end, arrows]) => [way * 2 + end, arrows])),
    plans = new Map<number, Turn[][]>();
  const planOf = (way: number, forth: boolean): Turn[][] => {
    const key = way * 2 + Number(forth),
      had = plans.get(key),
      { at, ends, lanes } = ways[way],
      n = at.length,
      node = ends[forth ? 1 : 0],
      hx = forth ? at[n - 2] - at[n - 4] : at[0] - at[2],
      hy = forth ? at[n - 1] - at[n - 3] : at[1] - at[3],
      lh = Math.hypot(hx, hy) || 1;
    if (had) return had;
    const plan = allowed(
      lanes[forth ? 0 : 1],
      (arms.get(node) ?? []).flatMap((k) => {
        const o = ways[k],
          out = o.ends[0] === node,
          many = o.lanes[out ? 0 : 1],
          m = o.at.length,
          ex = out ? o.at[2] - o.at[0] : o.at[m - 4] - o.at[m - 2],
          ey = out ? o.at[3] - o.at[1] : o.at[m - 3] - o.at[m - 1],
          straight = (hx * ex + hy * ey) / lh / (Math.hypot(ex, ey) || 1);
        return k === way || o.rank < 0 || !many || straight < -0.75
          ? []
          : [{ turn: turning(straight, hx * ey - hy * ex), many }];
      }),
      painted.get(key),
    );
    plans.set(key, plan);
    return plan;
  };
  const extend = (r: Ride): boolean => {
    const w = ways[r.way],
      bike = r.fleet === "bikes",
      slow = r.fleet === "carts" ? rules.carts.fast : Infinity,
      node = w.ends[r.forth ? 1 : 0],
      n = r.path.far.length,
      hx = r.path.at[n * 2 - 2] - r.path.at[n * 2 - 4],
      hy = r.path.at[n * 2 - 1] - r.path.at[n * 2 - 3],
      lh = Math.hypot(hx, hy) || 1;
    const plan = bike ? [] : planOf(r.way, r.forth);
    let best = -9,
      to = -1,
      forth = true,
      on: Turn = "on";
    const set = r.crew?.route[r.leg + 1] ?? r.call?.route[r.leg + 1],
      tracks = r.after
        ? follows(
            r.way * 2 + Number(r.forth),
            r.after.legs,
            (key) => key >> 1 !== r.way && ways[key >> 1].ends[key & 1 ? 0 : 1] === node,
          )
        : null;
    if (r.after && !tracks) r.after = undefined;
    if (tracks) {
      to = tracks.key >> 1;
      forth = (tracks.key & 1) === 1;
    } else if (set) [to, forth] = set;
    else
      for (const k of arms.get(node) ?? []) {
        const o = ways[k];
        if (
          k === r.way ||
          !workWay(r.model, o) ||
          (bike ? !o.bike : o.rank < 0 || o.pace > slow) ||
          (past() ? lost(o) : stalled.has(k)) ||
          (feast && closed(o))
        )
          continue;
        const out = o.ends[0] === node;
        if (!o.lanes[out ? 0 : 1]) continue;
        const m = o.at.length,
          ex = out ? o.at[2] - o.at[0] : o.at[m - 4] - o.at[m - 2],
          ey = out ? o.at[3] - o.at[1] : o.at[m - 3] - o.at[m - 1],
          straight = (hx * ex + hy * ey) / lh / (Math.hypot(ex, ey) || 1);
        if (straight < -0.75) continue;
        const turn = turning(straight, hx * ey - hy * ex);
        const worth =
          straight * 1.5 +
          chance() * 1.1 +
          (bike
            ? (o.bike === 2 ? 0.9 : -0.1 * o.rank) - (turn === "left" && w.lanes[r.forth ? 0 : 1] > 1 ? 2 : 0)
            : o.rank * 0.22) -
          (r.crew && o.rank < rules.ploughs.rank ? 2 : 0) -
          (bike || r.crew || plan[r.lane]?.includes(turn) ? 0 : 3) -
          (bike ? 0 : FULL * crammed(k, out) + (r.wide > o.wide - ROOM ? TIGHT : 0));
        if (worth > best) {
          best = worth;
          to = k;
          forth = out;
          on = turn;
        }
      }
    if (to < 0) return false;
    if (r.crew && !set) r.crew.route.push([to, forth]);
    if (r.crew || r.call) r.leg += 1;
    const name = () => `${r.way} ${r.forth} ${bike ? "b" : r.lane}`,
      was = name();
    r.way = to;
    r.forth = forth;
    r.lane = r.crew
      ? berth(ways[to].lanes[forth ? 0 : 1], r.file)
      : bike
        ? 0
        : exit(
            r.lane,
            plan,
            on,
            Math.max(1, ways[to].lanes[forth ? 0 : 1]),
            (n) => queued[(to * 2 + Number(forth)) * LANES + n] + chance(),
          );
    if (tracks) r.lane = tracks.lane;
    if (r.call && r.leg === r.call.route.length - 1) r.lane = Math.max(1, ways[to].lanes[forth ? 0 : 1]) - 1;
    let line = track(ways[to], forth, r.lane, bike);
    if (!net.trim[node] && Math.hypot(line[0] - r.path.at[n * 2 - 2], line[1] - r.path.at[n * 2 - 1]) > 0.6) {
      shorten(r.path, r.s + r.front + 2);
      line = trimmed(line, TAPER, 0);
    }
    join(r.path, line, ways[to], rules[r.fleet]);
    r.legs.push({ key: to * 2 + Number(forth), lane: r.lane, end: r.path.far[r.path.far.length - 1] });
    if (!bike) count(to * 2 + Number(forth), r.lane, r.front - r.rear + 2);
    mark(
      r,
      crossings,
      { from: was, to: name(), rank: w.rank, turn: r.path.far[r.path.far.length - 1] - long(line) },
      back,
    );
    return true;
  };
  let counted = { x: 1e9, y: 1e9, long: 0 };
  const lanesHere = (): number => {
    if (Math.hypot(counted.x - me.x, counted.y - me.y) > 40)
      counted = {
        x: me.x,
        y: me.y,
        long: ways.reduce(
          (sum, { rank, lanes: [f, b], at, long }) =>
            sum +
            (rank >= 0 &&
            Math.hypot((at[0] + at[at.length - 2]) / 2 - me.x, (at[1] + at[at.length - 1]) / 2 - me.y) < REACH
              ? long * (f + b)
              : 0),
          0,
        ),
      };
    return counted.long;
  };
  const unknown = ({ path: { far }, s, gates }: Ride): boolean => {
    const end = far[far.length - 1],
      last = gates.at(-1);
    return end - s < AHEAD + 20 || (last !== undefined && end - last.b < 2 && end - s < WHOLE);
  };
  const spot = (p: Path, s: number, from = 1, at = blank()): Spot => {
    let k = from;
    while (k < p.far.length - 1 && p.far[k] < s) k += 1;
    const l = p.far[k] - p.far[k - 1] || 1,
      t = (s - p.far[k - 1]) / l;
    at.k = k;
    at.dx = (p.at[k * 2] - p.at[k * 2 - 2]) / l;
    at.dy = (p.at[k * 2 + 1] - p.at[k * 2 - 1]) / l;
    at.x = p.at[k * 2 - 2] + at.dx * l * t;
    at.y = p.at[k * 2 - 1] + at.dy * l * t;
    at.up = p.up[k] === 1;
    at.pace = p.pace[k];
    return at;
  };
  const nose = blank(),
    at = blank(),
    mid = blank(),
    soon = blank(),
    tail = blank(),
    head = blank();
  const height = (x: number, y: number, up: boolean) =>
    up ? (world.deck(x, y) ?? world.height(x, y)) : footing(world.height(x, y), world.deck(x, y));
  const free = (x: number, y: number, r: number) => {
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i += 1)
      for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j += 1)
        for (let q = discs.first(i, j); q >= 0; q = discs.next(q)) {
          const o = discs.all[q];
          if (Math.hypot(o.x - x, o.y - y) < r + o.r) return false;
        }
    return true;
  };
  /** 0 in an ordinary hour, 1 in the fullest: then the cars crowd on the big streets. */
  const peak = (level: number): number => Math.max(0, Math.min(1, (level - 0.7) / 0.25));
  /** An ordinary hour fills the lanes as `room` says; from there to the fullest hour the cars grow to `rush` times as many, never above `most`. */
  const rushed = (level: number): number => level * (1 + (rules.cars.rush - 1) * peak(level));
  /** Says no more often the quieter a street is than the place where I stand: after eleven the cars are at the bars, not between the offices. */
  const quieter = (w: (typeof ways)[number], fleet: "cars" | "bikes"): boolean => {
    const k = Math.floor(w.at.length / 4) * 2;
    return chance() * 1.3 * much(fleet, me.x, me.y) > much(fleet, w.at[k], w.at[k + 1]);
  };
  /** Puts a patrol car behind one that is just coming. It takes the same turns, and stops it where he can see it. */
  const patrols = (one: Ride, w: Way, forth: boolean, rule: Rule): void => {
    const kind = street.list.findIndex((v) => v.id === manners.patrol.model),
      car = street.list[kind],
      paint = duty[manners.patrol.model]?.paint,
      s = one.s - manners.patrol.behind,
      path: Path = { at: [], up: [], far: [], pace: [] };
    if (kind < 0 || !paint || s < 1 || street.slots.length < 3 + HELD) return;
    join(path, track(w, forth, one.lane, false), w, rule);
    const p = spot(path, s),
      z = height(p.x, p.y, p.up);
    if (z === null || !free(p.x, p.y, 4)) return;
    dressed(paint);
    const r: Ride = {
      ...one,
      kind,
      path,
      s,
      seen: s,
      front: car.front,
      rear: car.rear,
      wide: Math.min(car.wide, 2.75) - 0.3,
      tall: car.tall,
      model: car.id,
      paint: new THREE.Color(paint),
      x: p.x,
      y: p.y,
      z,
      dx: p.dx,
      dy: p.dy,
      move: start(Math.atan2(p.dy, p.dx), chance()),
      gates: [],
      nerve: unshaken(),
      own: Math.floor(chance() * 4096),
      after: one,
      way: one.legs[0].key >> 1,
      forth: (one.legs[0].key & 1) === 1,
      lane: one.legs[0].lane,
      legs: [{ ...one.legs[0], end: path.far[path.far.length - 1] }],
    };
    while (extend(r) && unknown(r));
    if (pocket(r, crossings)) return;
    r.draw = street.slots.pop() ?? -1;
    rides.push(r);
    lay(r.x, r.y, r.z, 2, r);
  };
  /** What the law and bad luck do to a driver: a patrol car stops the one it follows, and one who looks at his phone rolls into the car ahead. */
  const strict = (r: Ride, far: number): void => {
    const { patrol, bump } = manners,
      o = r.after,
      calm = (q: Ride): boolean => q.nerve.does === "rides" && !q.turn && !q.over && !q.left,
      some = ([a, b]: number[]): number => a + chance() * (b - a);
    if (r.halt && clock > r.halt.until) {
      r.meek ||= r.halt.as !== "aside";
      r.halt = undefined;
      r.over = 0;
      r.after = undefined;
    }
    if (r.halt) {
      r.over = r.v > 0.1 && r.halt.as !== "bumped" ? -patrol.aside : r.over;
      return;
    }
    if (o && !rides.includes(o)) r.after = undefined;
    else if (
      o &&
      !o.halt &&
      far < patrol.sees &&
      o.v > 3 &&
      calm(r) &&
      calm(o) &&
      Math.hypot(o.x - r.x, o.y - r.y) < patrol.near &&
      r.legs[0].key === o.legs[0].key &&
      ways[o.legs[0].key >> 1].pace < 20 &&
      o.gates.every((g) => g.b < o.s + o.rear || g.a - o.s > patrol.free) &&
      r.gates.every((g) => g.b < r.s + r.rear || g.a - r.s > patrol.free)
    ) {
      const until = clock + some(patrol.lasts);
      o.halt = { until, as: "stopped" };
      r.halt = { until: until + 2.5, as: "patrol" };
      noise.horn(r, uni.uT.value, 0.9, false);
    }
    const by = r.by as Ride | null;
    if ((r.blind ?? 0) > clock) {
      if (r.gap > 0.3 || !by?.yard) {
        if (!by) r.blind = undefined;
        return;
      }
      const until = clock + some(bump.lasts);
      r.blind = undefined;
      shove(by, r.dx * bump.push, r.dy * bump.push, 0.6);
      r.v = 0;
      by.halt = { until, as: "bumped" };
      r.halt = { until: until + 3, as: "bumped" };
      noise.bump(r);
    } else if (
      clock - bumped > bump.again &&
      fault(r.own) === "dreams" &&
      by?.yard &&
      by.fleet === "cars" &&
      !by.halt &&
      !r.meek &&
      far < bump.sees &&
      r.v > 2 &&
      by.v < 1 &&
      r.gap < bump.from &&
      r.gap > 2 &&
      calm(r) &&
      calm(by)
    ) {
      bumped = clock;
      r.blind = clock + 6;
    }
  };
  /** The one that is called: it takes the streets that lead there, and starts out of his sight. When one of its `homes` is near, it comes from there. */
  const send = (
    model: string,
    to: { x: number; y: number },
    homes: readonly { x: number; y: number }[] = [],
    tried: readonly string[] = [],
  ): Ride | null => {
    const kind = street.list.findIndex((v) => v.id === model),
      car = street.list[kind],
      paint = duty[model]?.paint,
      row = rescue.kinds[model as keyof typeof rescue.kinds],
      around = new Set<number>();
    if (kind < 0 || !paint || !row || street.slots.length < 1 + HELD) return null;
    for (let i = -1; i < 2; i += 1)
      for (let j = -1; j < 2; j += 1)
        for (const k of near.get(`${Math.floor(to.x / GRID) + i},${Math.floor(to.y / GRID) + j}`) ?? []) around.add(k);
    const goal = nearest(ways, around, to, rescue.near),
      path: Path = { at: [], up: [], far: [], pace: [] };
    const begins = ([way, forth]: Leg): number => Math.max(1, ways[way].lanes[forth ? 0 : 1]) - 1,
      laid = ([way, forth]: Leg): Path => {
        const line: Path = { at: [], up: [], far: [], pace: [] };
        join(line, track(ways[way], forth, begins([way, forth]), false), ways[way], rules.cars);
        return line;
      };
    const starts =
      (far: number) =>
      (leg: Leg, along: number): boolean => {
        if (tried.includes(`${leg} ${along}`)) return false;
        const line = laid(leg),
          end = line.far[line.far.length - 1];
        if (!(end > along + 4) || crossings.tight.has(leg[0])) return false;
        const p = spot(line, along),
          off = Math.hypot(p.x - me.x, p.y - me.y),
          ahead2 = (p.x - me.x) * Math.cos(me.look) + (p.y - me.y) * Math.sin(me.look);
        return (
          off > rescue.close &&
          off < REACH &&
          (off > far || ahead2 < off * 0.3 || !clearSight(p)) &&
          height(p.x, p.y, p.up) !== null &&
          free(p.x, p.y, 6)
        );
      };
    const home = homes.find((h) => Math.hypot(h.x - me.x, h.y - me.y) < REACH),
      doors = new Set(home && near.get(`${Math.floor(home.x / GRID)},${Math.floor(home.y / GRID)}`)),
      leaves = starts(rescue.from),
      out = (leg: Leg, along: number): boolean => {
        if (!home || !doors.has(leg[0])) return false;
        const p = spot(laid(leg), along);
        return Math.hypot(p.x - home.x, p.y - home.y) < rescue.yard && leaves(leg, along);
      };
    /** Where every street is in his sight it comes from farther away. */
    const way =
      goal &&
      ((home && leads(ways, arms, goal, { from: rescue.from / 2, to: rescue.home }, out)) ??
        leads(ways, arms, goal, rescue, starts(150)) ??
        leads(ways, arms, goal, { from: rescue.from / 2, to: rescue.to * 1.5 }, starts(rescue.from)));
    if (!way) return null;
    const [first] = way.route;
    Object.assign(path, laid(first));
    const p = spot(path, way.along),
      z = height(p.x, p.y, p.up) ?? 0;
    const r: Ride = {
      fleet: "cars",
      kind,
      path,
      s: way.along,
      v: p.pace * 0.7,
      way: first[0],
      forth: first[1],
      lane: begins(first),
      paint: new THREE.Color(paint),
      front: car.front,
      rear: car.rear,
      wide: Math.min(car.wide, 2.75) - 0.3,
      tall: car.tall,
      model,
      gap: 99,
      lead: 0,
      wait: 0,
      x: p.x,
      y: p.y,
      z,
      dx: p.dx,
      dy: p.dy,
      move: start(Math.atan2(p.dy, p.dx), chance()),
      rider: null,
      draw: -1,
      look: Math.floor(chance() * 4),
      yard: street,
      crew: null,
      leg: 0,
      file: 0,
      off: 0,
      slide: 0,
      goal: 0,
      calm: Infinity,
      peek: 0,
      turned: -9,
      rang: -9,
      gates: [],
      seen: way.along,
      by: null,
      own: Math.floor(chance() * 4096),
      nerve: unshaken(),
      turn: null,
      over: 0,
      left: false,
      open: 0,
      legs: [{ key: first[0] * 2 + Number(first[1]), lane: begins(first), end: path.far[path.far.length - 1] }],
      call: { route: way.route, ...to, stops: row.stops, rest: null, held: 0, there: false },
    };
    while (extend(r) && unknown(r));
    if (pocket(r, crossings))
      return tried.length < TRIED ? send(model, to, homes, [...tried, `${first} ${way.along}`]) : null;
    r.draw = street.slots.pop() ?? -1;
    rides.push(r);
    lay(r.x, r.y, r.z, 2, r);
    return r;
  };
  const clearSight = ({ x, y }: { x: number; y: number }): boolean => {
    const ex = x - me.x,
      ey = y - me.y,
      far = Math.hypot(ex, ey);
    for (let d = 2; d < far - 1; d += 2) if (world.solid(me.x + (ex * d) / far, me.y + (ey * d) / far)) return false;
    return true;
  };
  /** Metres until the place where it is needed: Infinity while that street is not in its path yet. */
  const until = (r: Ride): number => {
    const { call } = r,
      [way, forth] = call!.route[call!.route.length - 1],
      key = way * 2 + Number(forth),
      k = r.legs.findIndex((l) => l.key === key),
      leg = r.legs[k];
    if (r.leg < call!.route.length - 1) return Infinity;
    if (!leg) return 0;
    if (call!.rest === null) {
      let least = Infinity;
      for (let s = k ? r.legs[k - 1].end : 0; s < leg.end; s += 1) {
        const q = spot(r.path, s),
          e = Math.hypot(q.x - call!.x, q.y - call!.y);
        if (e < least) {
          least = e;
          call!.rest = leg.end - s + call!.stops;
        }
      }
    }
    return leg.end - (call!.rest ?? 0) - r.s;
  };
  /** Its work is done: it is a car like the others again. */
  const released = (r: Ride): void => {
    r.call = r.halt = undefined;
    r.over = 0;
  };
  /** Everybody ahead of a siren goes to the side and stands. Before a junction, where nobody can get past them, and when it has waited behind them for long, they drive on instead. */
  const yields = (
    from: {
      x: number;
      y: number;
      dx: number;
      dy: number /** The whole road makes way, also what comes towards it. */;
      all?: boolean;
    },
    held = 0,
  ): void => {
    for (const r of rides) {
      const ex = r.x - from.x,
        ey = r.y - from.y,
        along = ex * from.dx + ey * from.dy,
        gate = r.gates[0];
      if (
        r === from ||
        r.fleet !== "cars" ||
        r.call ||
        r.free ||
        r.left ||
        r.turn ||
        (r.halt && r.halt.as !== "aside") ||
        along < 3 ||
        along > rescue.ahead * (from.all ? 1.5 : 1) ||
        Math.abs(ey * from.dx - ex * from.dy) > (from.all ? rescue.road : rescue.corridor)
      )
        continue;
      const same = r.dx * from.dx + r.dy * from.dy;
      if (same < 0.5 && !(from.all && same < -0.5)) continue;
      if (
        held > rescue.stuck / 2 ||
        ways[r.way].lanes[0] + ways[r.way].lanes[1] < 2 ||
        (gate && (gate.held || gate.a - r.s - r.front < rescue.gate))
      ) {
        if (r.halt) {
          r.halt = undefined;
          r.over = 0;
        }
        r.urged = uni.uT.value + rescue.stuck;
      } else if (uni.uT.value > (r.urged ?? 0)) r.halt = { until: clock + rescue.stands, as: "aside" };
    }
  };
  const arrive = (fleet: "cars" | "bikes" | "ploughs" | "carts", early: boolean, requested?: WorkModel) => {
    const { works: serves } = cityOf(settings.get().style);
    if (requested && (!serves || requested === "farm-tractor" || !layers().cars)) return null;
    if (
      requested === "garbage-truck" &&
      (!collectionHour(day().weekday, settings.get().hour) ||
        rides.filter((r) => r.model === requested).length >= works.garbage.most)
    )
      return null;
    const bike = fleet === "bikes",
      rule = rules[fleet],
      cart = fleet === "carts",
      old = past(),
      yard = fleet === "ploughs" ? depot : cart ? (stable?.yard ?? null) : street,
      reach = bike ? 190 : REACH,
      crews = fleet === "ploughs" ? rules.ploughs : null,
      full = fleet === "cars" || cart ? peak(much("cars", me.x, me.y)) : 0;
    for (let tries = 0; tries < 10; tries += 1) {
      const a = chance() * Math.PI * 2,
        r = early ? 10 + chance() * (crews?.first ?? reach) : reach * (0.72 + chance() * 0.26),
        here = near.get(
          `${Math.floor((me.x + Math.cos(a) * r) / GRID)},${Math.floor((me.y + Math.sin(a) * r) / GRID)}`,
        );
      if (!here?.size) continue;
      const way = [...here][Math.floor(chance() * here.size)],
        w = ways[way],
        forth = w.lanes[1] ? chance() < 0.5 : true;
      if (
        (requested && !workWay(requested, w)) ||
        (bike
          ? !w.bike || (w.bike === 1 && chance() < 0.5)
          : crews
            ? w.rank < crews.rank
            : w.rank < 0 || chance() > 0.25 - 0.17 * full + w.rank * (0.2 + 0.06 * full)) ||
        w.long < 14 ||
        crossings.tight.has(way) ||
        (cart && w.pace > rules.carts.fast) ||
        (old ? lost(w) : !me.dream && stalled.has(way)) ||
        (feast && closed(w)) ||
        (!bike && crammed(way, forth) > THICK) ||
        (fleet !== "ploughs" && quieter(w, cart ? "cars" : fleet))
      )
        continue;
      const count = w.lanes[forth ? 0 : 1],
        size = crews ? Math.min(count, Number(chosen(crews.teams, chance()))) : 1,
        crew: Crew | null = crews && { route: [[way, forth]], gang: [] },
        along = chance() * 0.9,
        made: Ride[] = [];
      const service =
        fleet !== "cars" || !serves
          ? {}
          : {
              "dump-truck": works.models["dump-truck"].share,
              "tow-truck": works.models["tow-truck"].share,
              "timber-truck": workWay("timber-truck", w) ? works.models["timber-truck"].share : 0,
            };
      const id =
          requested ??
          chosen(
            (fleet === "cars"
              ? { ...rule.kinds, ...onDuty(), ...service, schoolbus: school(), taxi: rules.cars.kinds.taxi * cabs() }
              : bike && old
                ? rules.bikes.old.kinds
                : rule.kinds) as Record<string, number>,
            chance(),
          ),
        found = yard?.list.findIndex((q) => q.id === id) ?? -1,
        kind = cart && found >= 0 ? footed(found, uni.uSeason.value.x) : found,
        car = yard?.list[kind],
        paint = new THREE.Color(
          duty[id]?.paint ??
            ("paints" in rule
              ? chosen((bike && old ? rules.bikes.old.paints : rule.paints) as Record<string, number>, chance())
              : "#ffffff"),
        );
      if (duty[id]) dressed(duty[id].paint);
      if (kind < 0 || (yard && yard.slots.length < size + HELD)) return;
      for (let q = 0; q < size; q += 1) {
        const file = size - 1 - q,
          n = crew
            ? berth(count, file)
            : id === "garbage-truck" || id === "timber-truck"
              ? count - 1
              : Math.floor(chance() * count),
          path: Path = { at: [], up: [], far: [], pace: [] };
        join(path, track(w, forth, n, bike), w, rule);
        const s = path.far.length < 2 ? -1 : along * path.far[path.far.length - 1] - q * (crews?.stagger ?? 0);
        if (s < 0) break;
        const p = spot(path, s),
          far = Math.hypot(p.x - me.x, p.y - me.y),
          z = height(p.x, p.y, p.up);
        if (z === null || far > reach || (far < 14 && me.lift < 20) || !free(p.x, p.y, bike ? 3 : 8)) break;
        made.push({
          fleet,
          kind,
          path,
          s,
          v: Math.min(p.pace * 0.7, id === "garbage-truck" ? works.garbage.pace : Infinity),
          way,
          forth,
          lane: n,
          paint,
          front: car?.front ?? 1,
          rear: car?.rear ?? -1,
          wide: car ? Math.min(car.wide, 2.75) - 0.3 : 0.6,
          tall: car?.tall ?? 1.8,
          model: car?.id ?? "bike",
          ...(id === "garbage-truck" && { collection: { left: works.garbage.spacing } }),
          gap: 99,
          lead: 0,
          wait: 0,
          x: p.x,
          y: p.y,
          z,
          dx: p.dx,
          dy: p.dy,
          move: start(Math.atan2(p.dy, p.dx), chance()),
          rider: null,
          ...(cart && car?.drawn && stable && { team: stable.drives.harness(car.drawn, chance) }),
          draw: -1,
          look: Math.floor(chance() * 4),
          yard,
          crew,
          leg: 0,
          file,
          off: 0,
          slide: 0,
          goal: 0,
          calm: Infinity,
          peek: 0,
          turned: -9,
          rang: -9,
          gates: [],
          seen: s,
          by: null,
          own: Math.floor(chance() * 4096),
          nerve: unshaken(),
          turn: null,
          over: 0,
          left: false,
          open: 0,
          legs: [{ key: way * 2 + Number(forth), lane: n, end: path.far[path.far.length - 1] }],
        });
      }
      if (
        made.length < size ||
        made.some((one) => {
          while (extend(one) && unknown(one));
          const usable = (one.path.far.at(-1) ?? 0) - one.s;
          return (
            pocket(one, crossings) ||
            (one.collection !== undefined && usable < works.garbage.spacing + works.garbage.clearance)
          );
        })
      )
        continue;
      crew?.gang.push(...made);
      if (
        fleet === "cars" &&
        !me.dream &&
        !old &&
        id !== manners.patrol.model &&
        id !== "schoolbus" &&
        !workModel(id) &&
        chance() < manners.patrol.share
      )
        patrols(made[0], w, forth, rule);
      for (const one of made) {
        if (yard) one.draw = yard.slots.pop() ?? -1;
        if (bike) riders.mount(one, rides, chance);
        rides.push(one);
        lay(one.x, one.y, one.z, 2, one);
        if (crew)
          for (let d = 0; d < one.s; d += 2) {
            const q = spot(one.path, d);
            clear2(one, q.x, q.y, q.dx, q.dy, (one.s - d) / 6);
          }
      }
      return made[0];
    }
    return null;
  };
  /** Solarpunk needs no traffic lights, and the 1890s had none. */
  const lit = (): boolean => !me.dream && !past();
  /** Where a post with lamps lies on the ground, nobody waits for its light. */
  let dark: ReadonlySet<number> = new Set();
  const green = (k: number, dx: number, dy: number, t: number) =>
    dark.has(k) || lamp(k, side(net.lights[k][3], dx, dy), t) === "green";
  const notices = (r: Ride): boolean => {
    const e = (r.eyes ??= {
        since: clock,
        last: clock,
        slow: heeds(Boolean(r.team), chance(), chance()),
        honks: false,
      }),
      was = clock - e.since > e.slow;
    if (clock - e.last > 3) e.since = clock;
    e.last = clock;
    const is = clock - e.since > e.slow;
    if (is && (!was || e.since === clock) && r.v > 3 && !r.team) e.honks = true;
    return is;
  };
  const see = (r: Ride) => {
    const p = r.path,
      from = r.s + r.front,
      gate = nextGate(r),
      halt = gate ? gate.a - from : Infinity,
      end = Math.min(AHEAD, 7 + r.v * 2.6);
    spot(p, from, 1, nose);
    r.gap = halt < end ? Math.max(0.1, halt) : 99;
    r.lead = 0;
    r.by = null;
    r.him = r.stuck = false;
    for (let d = 0.8, k = nose.k; d <= Math.min(end, halt); d += 1.7) {
      k = spot(p, from + d, k, at).k;
      if (r.over) {
        at.x -= at.dy * r.over;
        at.y += at.dx * r.over;
      }
      for (let i = -1; i < 2; i += 1)
        for (let j = -1; j < 2; j += 1)
          for (
            let q = discs.first(Math.floor(at.x / CELL) + i, Math.floor(at.y / CELL) + j);
            q >= 0;
            q = discs.next(q)
          ) {
            const o = discs.all[q];
            const mate = o.who && "crew" in o.who ? o.who : null;
            if (
              o.who === r ||
              (mate && r.crew && mate.crew === r.crew && r.crew.gang.indexOf(mate) > r.crew.gang.indexOf(r))
            )
              continue;
            const ex = o.x - at.x,
              ey = o.y - at.y,
              side = Math.abs(ex * at.dy - ey * at.dx),
              along = ex * at.dx + ey * at.dy;
            if (
              Math.abs(along) > 1.7 ||
              apart(o.z - r.z, d) ||
              side > o.r + r.wide / 2 + (o.who ? 0.15 : r.over ? BESIDE : 0.5)
            )
              continue;
            if (o.him && !notices(r) && !young()) continue;
            const same = o.who ? o.who.dx * at.dx + o.who.dy * at.dy : 0;
            const past = o.who ? (o.who.x - r.x) * (r.dx + o.who.dx) + (o.who.y - r.y) * (r.dy + o.who.dy) : 1;
            if (
              o.who &&
              ((same < -0.3 && side > 0.9) ||
                (same > 0.5 && (past < 0 || (past === 0 && mate && rides.indexOf(mate) > rides.indexOf(r)))))
            )
              continue;
            /** Behind him a driver leaves room to pull out. */
            r.gap = Math.max(0.05, d + along - o.r - (o.him ? ROOMY : 0));
            r.lead = o.who && same > 0.3 ? o.who.v * same : 0;
            r.by = o.who;
            r.him = o.him;
            r.stuck = o.stuck;
            return;
          }
    }
  };
  const holds = (who: Ride | Box, knot: number, exit?: string): boolean => {
    if ("gates" in who)
      for (const g of who.gates) if (g.held && g.knot === knot && (!exit || g.exit === exit)) return true;
    return false;
  };
  type Counts = (who: Ride | Box, g: Gate, left: number) => boolean;
  const stays: Counts = (who, g, left) => !holds(who, g.knot, g.exit) && (who.v * who.v) / 5 < left,
    bars: Counts = (who, g) => !("gates" in who) || stops(who) || (who.v < 0.25 && !holds(who, g.knot)),
    point: [number, number] = [0, 0];
  /** Whether another one that counts stands where `m` will be at the length `s` of its path. */
  const taken = (
    m: Mover,
    g: Gate,
    x: number,
    y: number,
    s: number,
    spare: number,
    counts: Counts,
    left: number,
  ): boolean => {
    for (let i = -1; i < 2; i += 1)
      for (let j = -1; j < 2; j += 1)
        for (let q = discs.first(Math.floor(x / CELL) + i, Math.floor(y / CELL) + j); q >= 0; q = discs.next(q)) {
          const o = discs.all[q];
          if (
            o.who !== null &&
            o.who !== m &&
            !apart(o.z - m.z, s - m.s) &&
            Math.hypot(o.x - x, o.y - y) < o.r + m.wide / 2 + spare &&
            counts(o.who, g, left)
          )
            return true;
        }
    return false;
  };
  const may = {
    green: (m: Mover, g: Gate) => {
      if (g.light < 0 || !lit() || (m as Ride).nerve.does === "flees") return true;
      const [x, y] = spotOn(m.path, g.a - 1),
        [u, v] = spotOn(m.path, g.a),
        slack = (m as Ride).fleet === "cars" ? late((m as Ride).own) : 0;
      return (
        green(g.light, u - x, v - y, clock) ||
        ((m as Ride).call !== undefined && m.v < rescue.red) ||
        (slack > 0 && green(g.light, u - x, v - y, clock - slack))
      );
    },
    room: (m: Mover, g: Gate) => {
      if (((m as Ride).call?.held ?? 0) > rescue.stuck / 2) return true;
      const own = m.front - m.rear + SPARE,
        next = m.gates[m.gates.indexOf(g) + 1],
        end = next && !next.held ? next.a : Infinity;
      let need = own;
      for (const o of rides) if (o !== m && holds(o, g.knot, g.exit)) need += o.front - o.rear + SPARE;
      if (need > own && g.b + need > end) return false;
      for (let d = 0.5; d < need; d += 1.5) {
        if (g.b + d > m.path.far[m.path.far.length - 1]) break;
        const [x, y] = spotOn(m.path, g.b + d, point);
        if (taken(m, g, x, y, g.b + d, 0.2, stays, need - d)) return false;
      }
      return true;
    },
    clear: (m: Mover, g: Gate) => {
      const t = traced(m, g);
      for (let k = 0; k < t.length; k += 3) if (taken(m, g, t[k + 1], t[k + 2], t[k], 0.1, bars, 0)) return false;
      return true;
    },
  };
  const seen: (steer.Seen & { lead: number; who: unknown })[] = [],
    met: unknown[] = [],
    afoot: (steer.Near & { walks: Walker })[] = [],
    flank: steer.Seen[] = [];
  const meet = (d: number, who: unknown, x: number, y: number, need: number, gain = 0, lead = 0): void => {
    const ex = x - at.x,
      ey = y - at.y,
      along = ex * at.dx + ey * at.dy;
    if (Math.abs(along) > 0.9 || met.includes(who)) return;
    met.push(who);
    seen.push({
      lateral: ey * at.dx - ex * at.dy,
      need,
      gap: Math.max(0.05, d + along - need * 0.6 + gain),
      lead,
      who,
    });
  };
  const weave = (r: Ride, t: number) => {
    const p = r.path,
      from = r.s + r.front;
    seen.length = met.length = afoot.length = flank.length = 0;
    spot(p, from, 1, nose);
    const gate = nextGate(r),
      line = gate ? gate.a - from : Infinity;
    let halt = line < 14 ? Math.max(0.1, line) : 99;
    for (let d = 0.6, k = nose.k; d <= Math.min(12, 6 + r.v * 1.6); d += 1.2) {
      k = spot(p, from + d, k, at).k;
      if (halt === 99 && lit())
        for (const l of signs.get(cellOf(Math.floor(at.x / GRID), Math.floor(at.y / GRID))) ?? []) {
          const [x, y, q] = net.lights[l];
          if (
            !r.gates.some((g) => g.light === l) &&
            Math.hypot(nose.x - x, nose.y - y) >= q &&
            Math.hypot(at.x - x, at.y - y) < q &&
            !green(l, nose.dx, nose.dy, t) &&
            d > (r.v * r.v) / 9
          )
            halt = Math.max(0.1, d - 0.8);
        }
      for (const off of steer.LINES)
        if (off && world.solid(at.x - at.dy * off, at.y + at.dx * off))
          seen.push({ lateral: off, need: 0.3, gap: d, lead: 0, who: null });
      for (const q of world.posts(at.x, at.y, 3)) meet(d, q, q.x, q.y, q.r + 0.5);
      for (let i = -1; i < 2; i += 1)
        for (let j = -1; j < 2; j += 1)
          for (
            let q = discs.first(Math.floor(at.x / CELL) + i, Math.floor(at.y / CELL) + j);
            q >= 0;
            q = discs.next(q)
          ) {
            const o = discs.all[q],
              same = o.who ? o.who.dx * at.dx + o.who.dy * at.dy : 0;
            if (o.walks && !met.includes(o) && !apart(o.z - r.z, d)) {
              const ex = o.x - at.x,
                ey = o.y - at.y;
              if (Math.abs(ex * at.dx + ey * at.dy) <= 0.9)
                afoot.push({
                  lateral: ey * at.dx - ex * at.dy,
                  ahead: d,
                  child: (o.walks.kind ?? 0) >= riders.grown,
                  walks: o.walks,
                });
            }
            if (o.who !== r && !apart(o.z - r.z, d))
              meet(
                d,
                o,
                o.x,
                o.y,
                o.r + 0.3 + (o.who ? 0.2 : 0.3),
                Math.max(0, (o.who?.v ?? 0) * same) * 1.4,
                o.who && same > 0.3 ? o.who.v * same : 0,
              );
          }
    }
    for (let d = -5; d < 0.6; d += 1.4) {
      spot(p, Math.max(0, from + d), 1, at);
      for (let i = -1; i < 2; i += 1)
        for (let j = -1; j < 2; j += 1)
          for (
            let q = discs.first(Math.floor(at.x / CELL) + i, Math.floor(at.y / CELL) + j);
            q >= 0;
            q = discs.next(q)
          ) {
            const o = discs.all[q],
              ex = o.x - at.x,
              ey = o.y - at.y;
            if (o.who && o.who !== r && o.r > 0.5 && Math.abs(ex * at.dx + ey * at.dy) < 1 && !apart(o.z - r.z, d))
              flank.push({ lateral: ey * at.dx - ex * at.dy, need: o.r + 0.6, gap: 0 });
          }
    }
    const gaps = steer.flanked(steer.free(seen), flank, r.off);
    const goal = halt < 99 ? steer.nearest(r.off) : steer.line(gaps, r.off),
      look = steer.peeks(r.off, steer.LINES[goal], gaps[steer.nearest(r.off)], t - r.turned);
    if (look && goal !== r.goal) {
      r.peek = look;
      r.turned = t;
    }
    r.goal = goal;
    r.calm = steer.calm(afoot, r.off);
    r.gap = Math.min(halt, steer.room(gaps, r.off, r.goal));
    const next = seen.find((o) => o.gap === r.gap);
    r.lead = next?.lead ?? 0;
    r.by = (next?.who as { who?: unknown } | null)?.who ?? null;
    if (steer.rings(gaps[0], r.v, r.lead, t - r.rang)) {
      const heard = afoot.filter((o) => Math.abs(o.lateral) < 1.3);
      if (heard.length) {
        r.rang = t;
        noise.bell(r);
        for (const { walks } of heard) walks.shy = { x: r.x, y: r.y, dx: r.dx, dy: r.dy, left: 2.5 };
      }
    }
  };
  const bikeOf = (r: Ride): boolean => r.fleet === "bikes",
    quiet = (): number => uni.uT.value - (alarm.latest()?.t ?? -1e9);
  /** Whether nothing but itself stands within `room` of this place. Of what comes towards it, only what moves counts with `oncoming`. */
  const bare = (r: Ride, x: number, y: number, room: number, oncoming = false): boolean => {
    for (let i = -1; i < 2; i += 1)
      for (let j = -1; j < 2; j += 1)
        for (let q = discs.first(Math.floor(x / CELL) + i, Math.floor(y / CELL) + j); q >= 0; q = discs.next(q)) {
          const o = discs.all[q];
          if (
            o.who !== r &&
            !(oncoming && (!o.who || o.who.v < 0.5 || o.who.dx * r.dx + o.who.dy * r.dy > 0)) &&
            !apart(o.z - r.z, 0) &&
            Math.hypot(o.x - x, o.y - y) < o.r + room
          )
            return false;
        }
    return true;
  };
  /** Whether it lies ahead of him with no wall between. */
  const views = (r: Ride, { x, y }: { x: number; y: number }): boolean => {
    const ex = x - r.x,
      ey = y - r.y,
      far = Math.hypot(ex, ey);
    if (ex * r.dx + ey * r.dy < far * 0.1) return false;
    for (let d = 1.5; d < far - 1; d += 1.5) if (world.solid(r.x + (ex * d) / far, r.y + (ey * d) / far)) return false;
    return true;
  };
  /** The way to turn round in the street from where it is, or null at a junction, in a street of one direction, or against a wall. */
  const about = (r: Ride): Turning | null => {
    const bike = bikeOf(r),
      leg = r.legs[0],
      w = ways[leg.key >> 1],
      forth = (leg.key & 1) === 1,
      kind = r.yard?.list[r.kind],
      gate = r.gates[0];
    if (
      !w.lanes[forth ? 1 : 0] ||
      r.crew ||
      r.team ||
      (!bike && (kind?.long ?? 9) > 7.2) ||
      (gate && (gate.held || gate.a - r.s - r.front < 9)) ||
      leg.end - r.s < 12
    )
      return null;
    const line = track(w, !forth, 0, bike),
      back = r.rear * 0.62,
      x = r.x + r.dx * back,
      y = r.y + r.dy * back;
    let side = 1e9,
      to = 0,
      far = 0,
      run = 0;
    for (let k = 2; k < line.length; k += 2) {
      const ux = line[k] - line[k - 2],
        uy = line[k + 1] - line[k - 1],
        l = Math.hypot(ux, uy) || 1,
        t = Math.max(0, Math.min(1, ((x - line[k - 2]) * ux + (y - line[k - 1]) * uy) / l / l)),
        ex = line[k - 2] + ux * t - x,
        ey = line[k - 1] + uy * t - y,
        e = Math.hypot(ex, ey);
      if (e < side) {
        side = e;
        to = run + l * t;
        far = ey * r.dx - ex * r.dy;
      }
      run += l;
    }
    if (far < 1.4 || far > 22 || to < 8 || run - to < 10) return null;
    const close = Math.hypot(r.nerve.x - r.x, r.nerve.y - r.y) < 14,
      way = round(
        { x, y, face: Math.atan2(r.dy, r.dx) },
        far,
        bike ? 1.9 : (kind?.long ?? 5) > 5.6 ? 6 : 4.6,
        bike ? 0 : close ? 4 : 0,
      ),
      nose2 = r.front - back;
    for (let k = 0; k < way.length; k += 2) {
      const { x: a, y: b, face } = way[k],
        c = Math.cos(face),
        q = Math.sin(face);
      if (
        world.solid(a, b) ||
        world.solid(a + c * nose2, b + q * nose2) ||
        world
          .posts(a + c * nose2, b + q * nose2, 1)
          .some((o) => Math.hypot(o.x - a - c * nose2, o.y - b - q * nose2) < o.r + r.wide / 2)
      )
        return null;
    }
    return { way, k: 0, to: leg.key >> 1, forth: !forth, line };
  };
  /** One frame of turning round. True once it stands in the other lane and goes on from there. */
  const turned = (r: Ride, turn: Turning, dt: number): boolean => {
    const { way } = turn,
      k = Math.min(way.length - 2, Math.floor(turn.k)),
      a = way[k],
      b = way[k + 1],
      reach = Math.min(way.length - 1, k + 5),
      soon2 = way[reach],
      half = turn.home === undefined ? r.wide / 2 + 0.1 : (r.wide / 2) * TOUCHES,
      back = r.rear * 0.62;
    let free2 = true;
    for (let d = r.rear - back + 1; d <= r.front - back; d += 1.6) {
      const ex = soon2.x + Math.cos(soon2.face) * d,
        ey = soon2.y + Math.sin(soon2.face) * d;
      if (!bare(r, ex, ey, half)) free2 = false;
    }
    r.v = free2
      ? Math.min(
          r.v + (turn.home === undefined ? 4.5 : 1.8) * dt,
          paceAt(way, k, turn.home === undefined ? PANIC : crashes.returns.most, 4),
        )
      : 0;
    r.wait = r.v < 0.25 ? r.wait + dt : 0;
    turn.k += (r.v * dt) / (Math.hypot(b.x - a.x, b.y - a.y) || 0.25);
    return turn.k >= way.length - 1;
  };
  const poseOf = ({ way, k }: Turning): Pose => {
    const i = Math.min(way.length - 2, Math.floor(k)),
      f = Math.min(1, k - i),
      a = way[i],
      b = way[i + 1];
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, face: a.face + (b.face - a.face) * f, way: b.way };
  };
  /** Puts it on the other lane, where it ended its turn. */
  const rejoin = (r: Ride, { to, forth, line, way }: Turning): void => {
    const path: Path = { at: [], up: [], far: [], pace: [] },
      end = way[way.length - 1],
      back = r.rear * 0.62;
    join(path, line, ways[to], rules[r.fleet]);
    let best = 1e9,
      s = 0;
    for (let d = 0; d < path.far[path.far.length - 1]; d += 0.5) {
      const q = spot(path, d),
        e = Math.hypot(q.x - end.x, q.y - end.y);
      if (e < best) {
        best = e;
        s = d;
      }
    }
    const q = spot(path, s);
    Object.assign(r, {
      path,
      s: s - back,
      way: to,
      forth,
      lane: 0,
      gates: [],
      seen: s - back,
      turn: null,
      over: 0,
      off: (end.y - q.y) * q.dx - (end.x - q.x) * q.dy,
      slide: 0,
      goal: 0,
      gap: 99,
      by: null,
      legs: [{ key: to * 2 + Number(forth), lane: 0, end: path.far[path.far.length - 1] }],
    });
  };
  /** Its way leads straight over the junction, so the lane beside it does too. */
  const onward = (p: Path, from: number, to: number): boolean => {
    const a = spot(p, from),
      b = spot(p, to + 6);
    return a.dx * b.dx + a.dy * b.dy > 0.985;
  };
  /** Something stands in its lane and will not go: past it on the left, when nothing comes and no junction is near. */
  const passes = (r: Ride): void => {
    const p = r.path,
      long = r.front - r.rear;
    if (r.over) {
      for (let d = r.rear - 2; d < r.front + 7; d += 1.6) {
        spot(p, Math.max(0, r.s + d), 1, at);
        if (!bare(r, at.x, at.y, r.wide / 2 + 0.2)) return;
      }
      r.over = 0;
      return;
    }
    const leg = r.legs[0],
      w = ways[leg.key >> 1],
      forth = (leg.key & 1) === 1,
      gate = r.gates[0];
    /** He stands there, or what he left: with a lane of their own beside it they do not wait long. */
    const line = r.gap < 9 ? behind(r) : 0;
    if (
      line &&
      (line === 1 || r.gap > 1.5) &&
      r.wait > hurries(r.own) * line &&
      !(gate && gate.a - r.s < long + r.gap + 16 && !onward(p, r.s, gate.b))
    ) {
      for (const to of besides(w.lanes[forth ? 0 : 1], leg.lane, w.wide)) {
        let free = true;
        for (let d = r.rear - 12; free && d < r.front + 14; d += 1.7) {
          spot(p, Math.max(0, r.s + d), 1, at);
          free = bare(r, at.x - at.dy * to, at.y + at.dx * to, r.wide / 2 + 0.25);
        }
        if (free) {
          r.over = to;
          return;
        }
      }
    }
    if (line === 1 && r.him && gate?.held && r.wait > hurries(r.own)) {
      for (const to of ASIDES) {
        let free = true;
        for (let d = r.rear - 2; free && d < r.front + 9; d += 1.2) {
          spot(p, Math.max(0, r.s + d), 1, at);
          const x = at.x - at.dy * to,
            y = at.y + at.dx * to;
          free = bare(r, x, y, r.wide / 2 + BESIDE + 0.05) && !world.solid(x, y);
        }
        if (free) {
          r.over = to;
          return;
        }
      }
    }
    const by = r.by as Partial<Ride> | null,
      stands =
        by?.halt || by?.collection?.until !== undefined
          ? true
          : by?.nerve
            ? halts(by.nerve)
            : rounds(quiet() < NEWS, Boolean(r.team), Boolean(r.him || r.stuck), tired(r.wait, r.own));
    if (!stands || r.gap > 9 || (!r.call && r.wait < (by ? 0.8 : 3))) return;
    const lateral = lane(w, forth, leg.lane, false),
      need = r.gap + (by?.front ?? 1) - (by?.rear ?? -1) + long + 5;
    if (lateral - PASS < (-(w.lanes[0] + w.lanes[1]) * w.wide) / 2 + 1 || (gate && (gate.held || gate.a - r.s < need)))
      return;
    for (let d = r.rear - 5; d < need + 30; d += 1.7) {
      spot(p, Math.max(0, r.s + d), 1, at);
      const x = at.x - at.dy * PASS,
        y = at.y + at.dx * PASS;
      if (!bare(r, x, y, r.wide / 2 + 0.25, d > need) || (d < need && world.solid(x, y))) return;
    }
    r.over = PASS;
  };
  const litter: { one: Parked; t: number }[] = [];
  const beside2 = (r: Ride, far: number): { x: number; y: number } => {
    const [x, y] = [r.x - r.dy * far, r.y + r.dx * far];
    return world.solid(x, y) ? { x: r.x + r.dy * far, y: r.y - r.dx * far } : { x, y };
  };
  /** He gets off and runs. A bicycle falls where he drops it, a car keeps its open door. */
  const quits = (r: Ride, k: number): void => {
    const { nerve, model, paint, x, y, z, dx, dy } = r,
      bike = bikeOf(r),
      spot2 = beside2(r, bike ? 0.7 : r.wide / 2 + 0.55),
      id = r.rider
        ? riders.nameOf(r.rider)
        : (world.drives?.(r) ?? riders.nameOf({ who: r.own % riders.grown } as Rider));
    r.left = true;
    r.gates = [];
    if (bike) {
      const at2 = { model, paint: `#${paint.getHexString()}`, x, y, z, face: Math.atan2(dy, dx), lies: true };
      gone(k);
      const one = park(at2);
      if (one) litter.push({ one, t: uni.uT.value });
    }
    world.alight?.(
      id,
      { ...spot2, z, face: Math.atan2(spot2.y - nerve.y, spot2.x - nerve.x) },
      { x: nerve.x, y: nerve.y },
      model,
    );
  };
  const place = new THREE.Matrix4(),
    ahead = new THREE.Vector3(),
    up = new THREE.Vector3(),
    left = new THREE.Vector3(),
    tone = new THREE.Vector4(),
    ray = new THREE.Matrix4(),
    lean = new THREE.Euler();
  let frame = 0,
    dream = me.dream,
    era = past(),
    eager = 160,
    clock = 0,
    tractor: Parked | null = null,
    tractorTaken = false,
    worksAgain = 0;
  const gone = (k: number) => {
    const r = rides[k];
    riders.part(r);
    if (r.yard && r.draw >= 0) {
      r.yard.harm.clean(r.draw);
      r.yard.cars.setVisibleAt(r.draw, false);
      r.yard.shade.setVisibleAt(r.draw, false);
      r.yard.slots.push(r.draw);
    }
    r.crew?.gang.splice(r.crew.gang.indexOf(r), 1);
    rides.splice(k, 1);
  };
  const unseen = (r: Ride, far: number): boolean =>
    far > 60 && me.lift < 20 && (r.x - me.x) * Math.cos(me.look) + (r.y - me.y) * Math.sin(me.look) < far * 0.3;
  const one = (r: Ride) => (r.crew && r.crew.gang[0] !== r ? 0 : 1);
  const lead = (r: Ride, o: Ride): number => {
    const far = Math.hypot(o.x - r.x, o.y - r.y);
    if (far > 36) return far;
    let least = 1e9,
      at = far;
    for (let d = -12; d <= 40; d += 2) {
      const q = spot(r.path, Math.max(0, r.s + d)),
        ex = o.x - q.x,
        ey = o.y - q.y,
        e = Math.hypot(ex, ey);
      if (e < least) {
        least = e;
        at = d + Math.max(-2, Math.min(2, ex * q.dx + ey * q.dy));
      }
    }
    return at;
  };
  const pack = (r: Ride) => {
    const gang = r.crew?.gang ?? [],
      file = gang.indexOf(r),
      { stagger, apart } = rules.ploughs;
    if (file > 0) return hold(Math.min(...gang.slice(0, file).map((o) => lead(r, o))), stagger, apart);
    return gang.length > 1 && Math.hypot(gang[1].x - r.x, gang[1].y - r.y) > stagger * 3 ? 0.5 : 1;
  };
  const clear2 = (r: Ride, x: number, y: number, dx: number, dy: number, ago: number) => {
    const { blade, reachOut } = rules.ploughs;
    world.swept?.(r, x + dx * reachOut, y + dy * reachOut, dx, dy, blade, uni.uT.value - ago);
  };
  const step = (dt: number) => {
    clock += dt;
    beat.value = clock;
    frame += 1;
    if (dream !== me.dream) {
      dream = me.dream;
      eager = fresh = 160;
    }
    if (era !== past()) {
      era = past();
      eager = 160;
      for (let k = rides.length - 1; k >= 0; k -= 1) if (rides[k].fleet === "bikes") gone(k);
      emptyMarket();
    }
    if (feast !== crowdDay()) {
      feast = !feast;
      eager = 160;
      if (feast) {
        for (let k = rides.length - 1; k >= 0; k -= 1) if (closed(ways[rides[k].way])) gone(k);
        for (const p of parked.slice()) if (p !== tractor && shutToday(p.x, p.y)) unpark(p);
      }
    }
    const on = layers(),
      high = me.lift > 150,
      full = on.cars && !high,
      want = {
        carts:
          era && stable && full
            ? Math.round(
                Math.min(rules.carts.most, (lanesHere() / rules.carts.room) * (0.3 + rushed(much("cars", me.x, me.y)))),
              )
            : 0,
        cars:
          full && !era
            ? Math.round(Math.min(rules.cars.most, (lanesHere() / rules.cars.room) * rushed(much("cars", me.x, me.y))))
            : 0,
        bikes:
          on.bikes && me.lift < 90
            ? Math.round(
                rules.bikes.most * much("bikes", me.x, me.y) * (me.dream ? 1.6 : era ? rules.bikes.old.share : 1),
              )
            : 0,
        buses: 0,
        ploughs: due(rules.ploughs, uni.uSeason.value.x, full && !era && !me.dream),
      },
      have = { carts: 0, cars: 0, bikes: 0, buses: 0, ploughs: 0 };
    if ((want.ploughs || wished) && !asked) {
      asked = true;
      json<Vehicle[]>("/models/rides/machines-4.json")
        .then((l) => garage(scene, loader, l, rules.ploughs.gangs * 6 + HELD, true))
        .then((y) => {
          depot = y;
        })
        .catch((e) => {
          console.warn("no ploughs", String(e));
        });
    }
    if (era && !harnessed) {
      harnessed = true;
      Promise.all([
        json<Vehicle[]>("/models/rides/drawn-1.json").then((l) =>
          garage(scene, loader, l, rules.carts.most + 4 + HELD, false),
        ),
        teams(scene),
      ])
        .then(([yard, drives]) => {
          stable = { yard, drives };
          eager = 160;
        })
        .catch((e) => {
          harnessed = false;
          console.warn("no horses in the street", String(e));
        });
    }
    if (stable) stable.yard.cars.visible = stable.yard.shade.visible = era;
    const { works: serves } = cityOf(settings.get().style),
      d = day(),
      shift = serves && collectionHour(d.weekday, settings.get().hour);
    if (!serves) {
      tractor = null;
      for (const p of parked.slice()) if (workModel(p.model)) unpark(p);
    }
    for (let k = rides.length - 1; k >= 0; k -= 1) {
      const { model } = rides[k];
      if (workModel(model) && (!serves || (model === "garbage-truck" && !shift))) gone(k);
    }
    discs.clear();
    load.fill(0);
    queued.fill(0);
    for (const r of rides) {
      while (r.legs.length > 1 && r.legs[0].end < r.s + r.rear) r.legs.shift();
      if (r.fleet !== "bikes") for (const { key: k, lane: n } of r.legs) count(k, n, r.front - r.rear + 2);
    }
    for (const r of rides) {
      if (!r.kept && !r.call && !r.free) have[r.fleet] += one(r);
      for (let d = r.rear + 1; d <= r.front - 0.6; d += 1.9) lay(r.x + r.dx * d, r.y + r.dy * d, r.z, r.wide / 2, r);
      if (r.fleet === "bikes") lay(r.x, r.y, r.z, 0.45, r);
    }
    for (const b of world.buses?.() ?? [])
      for (let d = b.rear + 1.1; d < b.front - 0.6; d += 1.9) lay(b.x + b.dx * d, b.y + b.dy * d, b.z, b.wide / 2, b);
    for (const p of world.people()) lay(p.x, p.y, p.z, 0.35, null, p);
    for (const l of world.loose?.() ?? []) lay(l.x, l.y, l.z, l.r, null, null, false, l.stuck);
    const his = world.his?.() ?? null;
    if (me.lift < 2.5 && !offered.carried) {
      if (his) {
        const front = rowOf(me.x, me.y, his.face, his),
          back = his.joint === undefined ? null : rearOf({ x: me.x, y: me.y, face: his.face }, his.joint);
        for (const { x, y, r } of front) lay(x, y, NaN, r, null, null, true);
        if (back) for (const { x, y, r } of rowOf(back.x, back.y, back.face, back)) lay(x, y, NaN, r, null, null, true);
        if (his.halts)
          for (const { x, y, r } of barred(me, { ...his, halts: his.halts })) lay(x, y, NaN, r, null, null, true);
      } else lay(me.x, me.y, NaN, 0.8, null, null, true);
    }
    for (const p of parked) {
      const { x, y, z, kind, draw, yard } = p,
        far = Math.hypot(x - me.x, y - me.y);
      for (const c of parkedRounds(p)) lay(c.x, c.y, z, c.r + 0.1, null, null, false, true);
      yard.cars
        .setGeometryIdAt(draw, yard.shapeAt[kind * 2 + (far + me.lift * 0.6 < NEAR ? 0 : 1)])
        .setVisibleAt(draw, far < 220);
      yard.shade.setVisibleAt(draw, far < 140 && uni.uNight.value < 0.8);
    }
    if (serves && full && !tractor && !tractorTaken) {
      const { x, y, face, paint } = works.tractor,
        z = world.height(x, y);
      if (z !== null && Math.hypot(x - me.x, y - me.y) < REACH && !world.solid(x, y) && free(x, y, 3))
        tractor = park({ model: "farm-tractor", x, y, z, paint, face, driver: 0 });
    }
    if (shift && want.cars && clock >= worksAgain) {
      worksAgain = clock + works.garbage.retry;
      if (arrive("cars", true, "garbage-truck")) have.cars += 1;
    }
    for (const f of ["cars", "bikes", "carts"] as const) want[f] = Math.round(want[f] * quality().traffic);
    for (const f of ["cars", "bikes", "carts"] as const)
      for (let k = 0; k < (eager > 0 ? 5 : 1) && have[f] + k < want[f]; k += 1) arrive(f, eager > 0);
    if (eager > 0) eager -= 1;
    if (depot) {
      depot.cars.visible = depot.shade.visible = have.ploughs > 0 || parked.some((p) => p.yard === depot);
      if (have.ploughs < want.ploughs) arrive("ploughs", fresh > 0 && !have.ploughs);
      if (fresh > 0) fresh -= 1;
    }
    settle(rides, clock, may, back);
    const now = uni.uT.value,
      awake = quiet() < NEWS;
    warns.begin();
    let jam = 0;
    for (let k = litter.length - 1; k >= 0; k -= 1) {
      const { one, t } = litter[k],
        far = Math.hypot(one.x - me.x, one.y - me.y);
      if (!parked.includes(one)) litter.splice(k, 1);
      else if (
        now - t > LITTER &&
        quiet() > LITTER &&
        (far > 200 ||
          (far > 60 && me.lift < 20 && (one.x - me.x) * Math.cos(me.look) + (one.y - me.y) * Math.sin(me.look) < 0))
      ) {
        unpark(one);
        litter.splice(k, 1);
      }
    }
    flashes.begin();
    throws.begin();
    riders.begin();
    let beams = 0;
    for (let k = rides.length - 1; k >= 0; k -= 1) {
      const r = rides[k],
        bike = r.fleet === "bikes",
        rule: Rule = rules[r.fleet],
        p = r.path,
        far = Math.hypot(r.x - me.x, r.y - me.y);
      let open = !r.turn && !r.free;
      while (open && unknown(r)) open = extend(r);
      const left2 = p.far[p.far.length - 1] - r.s;
      if (
        r.sunk
          ? r.sunk.gone
          : r.lost
            ? unseen(r, far) && far > STAYS
            : r.free
              ? false
              : r.call
                ? era || !on.cars || (!r.turn && left2 < r.front + 0.5)
                : !r.kept &&
                  (far > (bike ? 220 : REACH * 1.12) ||
                    (!r.turn && left2 < r.front + 0.5) ||
                    (r.left && quiet() > LITTER && unseen(r, far)) ||
                    !want[r.fleet] ||
                    (have[r.fleet] > want[r.fleet] * 1.2 && far > 90) ||
                    (r.wait > WEARY && !r.crew && unseen(r, far)))
      ) {
        if (!r.call) have[r.fleet] -= one(r);
        gone(k);
        continue;
      }
      const fleet: Scared | null = bike ? "bikes" : r.fleet === "cars" || r.fleet === "carts" ? r.fleet : null,
        team = r.team ?? null,
        drawn = team ? (r.yard?.list[r.kind].drawn ?? null) : null;
      if (fleet && !r.call && !r.free && (awake || r.nerve.does !== "rides")) {
        const was = r.nerve.does,
          plan: { now: Turning | null } = { now: null },
          can = (): Can => {
            plan.now = about(r);
            const amid = !bike && r.gates.some((g) => g.held);
            return {
              turns: plan.now !== null,
              leaves: !amid && (bike ? !!r.rider && !r.rider.child : r.model !== "schoolbus" && !team),
              stands: !amid,
            };
          };
        const done =
          was === "leaves"
            ? r.v < 0.3 && now - r.nerve.since > (bike ? 0.35 : 0.9) && (bike || r.open >= 1)
            : was === "turns" && r.turn === null;
        r.nerve = feels(r.nerve, fleet, {
          t: now,
          dt,
          own: r.own,
          news: alarm.heard(r, r.nerve.heard, now, (a) => views(r, a)),
          x: r.x,
          y: r.y,
          dx: r.dx,
          dy: r.dy,
          v: r.v,
          can,
          done,
        });
        const { does } = r.nerve,
          luck = (r.own * 0.381966) % 1;
        if (does !== was) {
          if (does === "turns") {
            r.turn = plan.now;
            r.over = 0;
          }
          if (does === "starts" && far < 90 && !team) {
            if (r.v > 2) noise.brakes(r, bike);
            if (!bike && luck < 0.3) noise.horn(r, now, luck, true);
          }
          if (does === "left") {
            quits(r, k);
            if (bike) {
              have.bikes -= 1;
              continue;
            }
          }
        }
        if (
          !bike &&
          !team &&
          !r.left &&
          r.wait > 1.2 &&
          far < 110 &&
          now - r.rang > 3 + luck * 5 &&
          r.by &&
          quiet() < 45 &&
          noise.horn(r, now, luck, luck > 0.5)
        )
          r.rang = now;
        if (does === "leaves" && !bike && r.v < 0.05) r.open = Math.min(1, r.open + dt * 3);
      }
      const place3 = !bike && !team && !r.left && !r.turn && !r.free && r.wait > 1 && far < 110 ? behind(r) : 0;
      if (place3 && !his?.serves) {
        jam += 1;
        const does = frets(r.wait, now - r.rang, r.own, place3 > 1);
        if (does === "flash") {
          r.rang = now;
          r.blinks = now;
        } else if (does && noise.horn(r, now, (r.own * 0.381966) % 1, does === "long")) {
          r.rang = now;
          if (place3 === 1) r.blinks = now;
        }
      }
      const nerve = fleet && r.nerve.does !== "rides" ? r.nerve : null,
        wild = nerve && fleet ? shaken(nerve, fleet) : null;
      if (r.lost && clock > (r.halt?.until ?? 0) && (frame + r.look) % 60 === 0) leaves(r);
      if (r.turn && turned(r, r.turn, dt)) {
        if (r.turn.home === undefined) rejoin(r, r.turn);
        else {
          Object.assign(r, { s: r.turn.home, turn: null, off: 0, over: 0, slide: 0 });
        }
      } else if (r.turn?.home !== undefined && r.wait > crashes.returns.again) astray(r);
      if (r.s > 160 && !r.turn) {
        const cut = spot(p, r.s - 40).k - 1,
          base = p.far[cut];
        p.at.splice(0, cut * 2);
        p.up.splice(0, cut);
        p.pace.splice(0, cut);
        p.far = p.far.slice(cut).map((v) => v - base);
        r.s -= base;
        r.seen -= base;
        for (const l of r.legs) l.end -= base;
        for (const g of r.gates) {
          g.edge -= base;
          g.a -= base;
          g.b -= base;
          g.trace = null;
        }
      }
      spot(p, r.s + r.front * 0.5, 1, mid);
      if (!r.turn && !r.free && (frame + r.look) % (bike ? 6 : 3) === 0) {
        if (bike) weave(r, clock);
        else {
          see(r);
          if (
            (r.fleet === "cars" || team) &&
            !r.left &&
            (r.over || r.wait > 0.8 || r.call) &&
            !r.halt &&
            r.collection?.until === undefined
          )
            passes(r);
        }
      }
      const leg = r.legs[0],
        clear =
          !!r.collection &&
          !r.left &&
          !r.halt &&
          !nerve &&
          !r.hit &&
          !r.turn &&
          !r.over &&
          leg.end - r.s - r.front > works.garbage.clearance &&
          r.gates.every(
            (g) => g.b < r.s + r.rear - works.garbage.clearance || g.a > r.s + r.front + works.garbage.clearance,
          );
      if (r.left && r.collection) r.collection = undefined;
      if (r.collection)
        r.collection = collection(r.collection, { clock, speed: r.v, clear, luck: (r.own * 0.6180339887) % 1 });
      const workPace = r.collection ? collectionPace(r.collection, clear) : Infinity;
      const rest = r.call && !r.call.there ? until(r) : Infinity;
      if (r.call && !r.call.there) {
        r.call.held = r.v < 0.3 ? r.call.held + dt : 0;
        if ((frame + r.look) % 12 === 0) yields(r, r.call.held);
        if (rest < SLOWS / 2 && r.gap > rest && !r.halt && !r.over) r.halt = { until: Infinity, as: "called" };
        if (
          rest < 1 ||
          (r.call.held > rescue.stuck &&
            Math.hypot(r.call.x - r.x, r.call.y - r.y) < rescue.near * Math.min(2, r.call.held / rescue.stuck))
        ) {
          r.call.there = true;
          r.halt = { until: Infinity, as: "called" };
        }
      }
      /** A carriage stops for somebody at the kerb who looks at it, and for him while he gets on. */
      const asks = uni.uT.value - (r.calls ?? -9) < 0.3,
        left3 =
          team && !r.left && !asks && far < 60 && (r.waited ?? 0) < WAITED
            ? hailed(hails.him, r, HALTS, KERB, undefined, r.nods ? NODS : SEES)
            : rest < SLOWS
              ? Math.max(0, rest)
              : null,
        stops = asks || left3 !== null || r.halt !== undefined || r.collection?.until !== undefined,
        eased = Math.sqrt(2 * EASY * Math.max(0, left3 ?? 0));
      r.nods = left3 !== null;
      if (team) r.waited = far > FORGETS ? 0 : (r.waited ?? 0) + (left3 !== null && r.v < 0.3 ? dt : 0);
      if (r.fleet === "cars" && !team && !r.free && !past()) strict(r, far);
      const wish = Math.max(
          0.01,
          Math.min(
            Math.max(2, Math.min(mid.pace, spot(p, r.s + r.front + r.v * 1.1, 1, soon).pace)) *
              (r.fleet === "cars" && !r.meek && !r.after && Math.min(mid.pace, soon.pace) > (rule.turn ?? 0) + 0.5
                ? Math.max(hurry(r.own), uni.uT.value < (r.urged ?? 0) ? 1.25 : 0, r.call ? rescue.pace : 0)
                : 1) *
              (r.crew ? pack(r) : drawn ? drawn.pace : uni.uSeason.value.x > 0.5 ? 0.8 : 1) *
              (wild ? (mid.pace > (rule.turn ?? 0) + 0.5 ? wild.pace : 1.2) : 1),
            bike ? r.calm : workPace,
            wild?.top ?? Infinity,
            r.over ? (!r.halt && Math.abs(r.off - r.over) > EDGES ? NOSES : 6) : Infinity,
          ),
        ),
        dv = r.v - r.lead,
        brake =
          rule.gap +
          Math.max(
            0,
            r.v * rule.headway * (wild?.close ?? 1) + (r.v * dv) / (2 * Math.sqrt(rule.accelerate * rule.brake)),
          ),
        slam = nerve !== null && halts(nerve) && !(bike && nerve.does === "starts" && r.v < SHY),
        pull = r.turn
          ? 0
          : (r.blind ?? 0) > clock
            ? r.v > manners.bump.speed
              ? -1.5
              : 0.4
            : slam
              ? r.v > 0
                ? -SLAMS
                : 0
              : Math.max(
                  -7,
                  rule.accelerate * (wild?.pull ?? 1) * (1 - (r.v / wish) ** 4 - (brake / Math.max(r.gap, 0.3)) ** 2),
                );
      const { hit } = r;
      if (r.free) r.v = Math.max(0, r.free.m.vx * Math.cos(r.free.m.face) + r.free.m.vy * Math.sin(r.free.m.face));
      else if (!r.turn) {
        r.v = Math.max(0, r.v + (stops ? Math.min(pull, r.v > eased ? -EASY * 1.25 : pull) : pull) * dt);
        if (stops && eased < 1 && r.v < 0.3) r.v = 0;
        if (
          r.gap < rule.gap * 0.8 &&
          r.lead < 0.3 &&
          !((r.blind ?? 0) > clock) &&
          (!r.him || young() || r.v < ram.struck.least)
        )
          r.v = Math.min(r.v, r.gap * 0.5);
        r.gap -= Math.max(0, r.v - r.lead) * dt;
        r.wait = r.v < 0.25 && !stops ? r.wait + dt : 0;
        if (hit) {
          const stops = Math.exp(-3.2 * dt);
          hit.x += hit.vx * dt;
          hit.y += hit.vy * dt;
          hit.vx *= stops;
          hit.vy *= stops;
          if (clock < hit.until) {
            r.v = 0;
            r.wait = 0;
          } else {
            const eases = Math.exp(-0.9 * dt);
            hit.x *= eases;
            hit.y *= eases;
            if (Math.hypot(hit.x, hit.y) < 0.03) r.hit = undefined;
          }
        }
        const travel = r.collection?.left !== undefined && clear ? Math.min(r.v * dt, r.collection.left) : r.v * dt;
        r.s += travel;
        if (r.collection?.left !== undefined) {
          r.collection.left = Math.max(0, r.collection.left - travel);
          if (clear && r.collection.left === 0) r.v = 0;
        }
      }
      const a = spot(p, Math.max(0, r.s + (drawn ? 0 : r.rear * 0.62)), 1, tail),
        b = spot(p, r.s + (drawn ? (drawn.pin ?? drawn.horse) : r.front * 0.62), 1, head);
      if (bike) {
        const looking = clock - r.turned < (r.peek > 0 ? 0.55 : 0.25);
        Object.assign(r, steer.swerve(r, looking ? r.off : steer.LINES[r.goal], r.v, dt));
        for (const q of [a, b]) {
          q.x -= q.dy * r.off;
          q.y += q.dx * r.off;
        }
      } else if (r.over || r.off) {
        Object.assign(r, steer.swerve(r, r.over, Math.max(r.v, r.halt ? 1 : CREEPS), r.v > 0.1 ? dt : 0));
        for (const q of [a, b]) {
          q.x -= q.dy * r.off;
          q.y += q.dx * r.off;
        }
      }
      if (r.turn) {
        const { x, y, face } = poseOf(r.turn),
          up2 = ways[r.turn.to].up,
          long = (r.front - r.rear) * 0.62;
        Object.assign(a, { x, y, up: up2 });
        Object.assign(b, { x: x + Math.cos(face) * long, y: y + Math.sin(face) * long, up: up2 });
      }
      if (r.free) {
        const {
            x,
            y,
            m: { face },
          } = r.free,
          c = Math.cos(face),
          s = Math.sin(face);
        for (const [q, d] of [
          [a, r.rear * 0.62],
          [b, r.front * 0.62],
        ] as const) {
          q.x = x + c * d;
          q.y = y + s * d;
          const deck = world.deck(q.x, q.y),
            low = world.height(q.x, q.y);
          q.up = deck !== null && (low === null || Math.abs(deck - r.z) < Math.abs(low - r.z));
        }
      }
      const lx = b.x - a.x,
        ly = b.y - a.y,
        l = Math.hypot(lx, ly) || 1,
        za = r.sunk ? r.sunk.at.y : height(a.x, a.y, a.up),
        zb = r.sunk ? r.sunk.at.y : height(b.x, b.y, b.up),
        t = drawn ? 0 : -r.rear / (r.front - r.rear);
      if (za === null || zb === null) {
        gone(k);
        continue;
      }
      r.rise = (zb - za) / l;
      r.dx = lx / l;
      r.dy = ly / l;
      r.x = a.x + lx * t;
      r.y = a.y + ly * t;
      r.z = za + (zb - za) * t;
      if (hit) {
        r.x += hit.x;
        r.y += hit.y;
      }
      if (r.crew) {
        const works = r.wait < 1.5;
        r.gear = geared(r.gear ?? { ...still(), lift: 0 }, { ahead: r.v * dt, turn: 0, gauge: 0, works, dt });
        if (works) clear2(r, r.x, r.y, r.dx, r.dy, 0);
      }
      if (!r.yard) continue;
      const make = r.yard.list[r.kind],
        face = Math.atan2(r.dy, r.dx) + (bike ? Math.atan2(r.slide, Math.max(1.2, r.v)) : 0);
      r.move = travel(r.move, face, r.v * (r.turn ? poseOf(r.turn).way : 1), pull, dt);
      if (bike) riders.step(r, pull, dt);
      ahead.set(lx, zb - za, -ly).normalize();
      left.set(-ly / l, 0, -lx / l);
      up.crossVectors(ahead, left).normalize();
      if (up.y < 0) up.negate();
      left.crossVectors(up, ahead);
      place.makeBasis(left, up, ahead).setPosition(r.x, r.z + 0.02, -r.y);
      if (bike && nerve?.does === "starts")
        place.multiply(
          ray.makeRotationZ(Math.sin((now - nerve.since) * 21) * 0.13 * Math.max(0, 1 - (now - nerve.since) * 1.8)),
        );
      if (bike) riders.tip(r, place);
      else if (r.sunk) place.compose(r.sunk.at, r.sunk.turn, ONE);
      else place.multiply(ray.makeRotationZ(-sway(r.move, r.v))).multiply(ray.makeRotationX(-pitch(r.move)));
      if (team && drawn && stable) {
        r.kind = footed(r.kind, uni.uSeason.value.x);
        r.model = r.yard.list[r.kind].id;
        if (team.gone) {
          team.fell = Math.min(1, team.fell + dt * FALLS);
          if (drawn.tips)
            place
              .multiply(ray.makeTranslation(0, drawn.axle ?? 0, 0))
              .multiply(ray.makeRotationX(drawn.tips * team.fell * team.fell))
              .multiply(ray.makeTranslation(0, -(drawn.axle ?? 0), 0));
        }
        const ox = b.x,
          oy = b.y,
          h = spot(p, r.s + drawn.horse, 1, at);
        stable.drives.show(
          team,
          drawn,
          place,
          r.v,
          face,
          h.x - h.dy * r.off - ox,
          h.y + h.dx * r.off - oy,
          height(h.x, h.y, h.up) ?? r.z,
          dt,
        );
      }
      const { cars, shade, shapeAt, shadeAt, list: kinds } = r.yard,
        lamps = kinds[r.kind].lamps;
      if (r.gear && far < 130) {
        const load = Math.min(1, r.v / rules.ploughs.pace);
        place.multiply(ray.makeRotationFromEuler(lean.set(...tremble(uni.uT.value + r.draw, load))));
        for (const jet of make.jets ?? [])
          throws.put(place, jet, jet.fume ? 0.5 + 0.5 * load : r.gear.flow, r.z, r.dx * r.v, r.dy * r.v);
      }
      if (lamps && far < 260 && !r.sunk) flashes.put(place, lamps);
      const workLamps =
        !r.left && far < works.flash.reach ? workLights(r.model, clock, r.collection?.until !== undefined) : undefined;
      if (workLamps) flashes.put(place, workLamps, false);
      if (!bike && !team && !r.sunk && far < 160) {
        if (nerve?.does === "stands" || (r.halt && r.halt.as !== "patrol" && r.halt.as !== "called"))
          warns.hazard(place, r, (r.own * 0.6180339887) % 1);
        if (r.blinks !== undefined && now - r.blinks < BLINKS) warns.flash(place, r, now - r.blinks);
        if (r.halt?.as === "patrol" || (r.wails ?? 0) > clock || r.call) warns.siren(place, lampsOf(r.model));
        if (r.open) warns.door(place, r.open, r.paint, { wide: make.wide, tall: r.tall });
      }
      const slot = r.draw,
        shape = r.kind * 2 + (far + me.lift * 0.6 < NEAR ? 0 : 1);
      cars.setGeometryIdAt(slot, shapeAt[shape]).setMatrixAt(slot, place);
      shade.setGeometryIdAt(slot, shadeAt[r.kind * 2 + 1]).setMatrixAt(slot, place);
      cars.setVisibleAt(slot, true);
      shade.setVisibleAt(slot, far < 140 && uni.uNight.value < 0.8 && !r.sunk);
      tone.set(
        r.yard.harm.stain(slot, r.kind, packed(r.paint), r.harm, place),
        r.move.roll,
        team ? team.turn : wheelTurn(r.move, make.base ?? (r.front - r.rear) * 0.6),
        team
          ? team.fell
          : bike
            ? riders.wind(r)
            : r.gear
              ? lever(pull < -0.9 || r.v < 0.2, r.gear.lift)
              : pull < -0.9 || r.v < 0.2
                ? 1
                : 0,
      );
      cars.setColorAt(slot, tone as unknown as THREE.Color);
      if (bike) {
        riders.show(r, place, clock - r.turned < 0.9 ? r.peek * 1.2 : 0, dt);
        continue;
      }
      if (!team && uni.uNight.value > 0.05 && far < 200) {
        ray
          .makeBasis(left.multiplyScalar(5.5), up, ahead.multiplyScalar(17))
          .setPosition(
            r.x + r.dx * (r.front + 8.4),
            r.z + ((zb - za) / l) * (r.front + 8.4) + 0.12,
            -(r.y + r.dy * (r.front + 8.4)),
          );
        beam.setMatrixAt(beams, ray);
        beams += 1;
      }
    }
    flashes.end();
    warns.end();
    if (jam >= JAM && now - jammed > 20) {
      jammed = now;
      happen("jammed", undefined, jam);
    }
    throws.end();
    beam.count = beams;
    beam.visible = beams > 0;
    if (beams) beam.instanceMatrix.needsUpdate = true;
  };
  const stood = new THREE.Vector3(),
    upright = new THREE.Vector3(),
    axis = new THREE.Vector3();
  /** Takes a ride out of the traffic: whoever sat on it is left over. */
  const take = (r: Ride): Taken | null => {
    const k = rides.indexOf(r);
    if (k < 0 || !r.yard) return null;
    const { model, harm, x, y, z, dx, dy } = r,
      out = {
        own: r.own,
        model,
        harm,
        paint: `#${r.paint.getHexString()}`,
        x,
        y,
        z,
        face: Math.atan2(dy, dx),
        rider: r.rider ? riders.nameOf(r.rider) : "",
        people: (r.team?.sits ?? []).map(({ who }) => riders.nameOf({ who } as Rider)),
        ...(r.team && { wagon: r }),
      };
    if (r.team) r.team.sits = [];
    r.kept = false;
    gone(k);
    return out;
  };
  /** Puts a car in the street that somebody else drives: null where there is no room for it. */
  const enters = (model: string, paint: string, at: Free): Ride | null => {
    const kind = street.list.findIndex((v) => v.id === model),
      car = street.list[kind],
      {
        x,
        y,
        m: { face },
      } = at,
      c = Math.cos(face),
      s = Math.sin(face),
      z = height(x, y, false);
    if (
      !car ||
      z === null ||
      street.slots.length < 1 + HELD ||
      ![0, 6, 12, 18].every((d) => free(x + c * d, y + s * d, d ? 2 : 5))
    )
      return null;
    dressed(paint);
    const r: Ride = {
      fleet: "cars",
      kind,
      path: {
        at: [x - c * BACK, y - s * BACK, x + c * FORE, y + s * FORE],
        up: [0, 0],
        far: [0, BACK + FORE],
        pace: [9, 9],
      },
      s: BACK,
      v: 0,
      way: 0,
      forth: true,
      lane: 0,
      paint: new THREE.Color(paint),
      front: car.front,
      rear: car.rear,
      wide: Math.min(car.wide, 2.75) - 0.3,
      tall: car.tall,
      model,
      gap: 99,
      lead: 0,
      wait: 0,
      x,
      y,
      z,
      dx: c,
      dy: s,
      move: start(face, chance()),
      rider: null,
      draw: street.slots.pop() ?? -1,
      look: Math.floor(chance() * 4),
      yard: street,
      crew: null,
      leg: 0,
      file: 0,
      off: 0,
      slide: 0,
      goal: 0,
      calm: Infinity,
      peek: 0,
      turned: -9,
      rang: -9,
      gates: [],
      seen: BACK,
      by: null,
      own: Math.floor(chance() * 4096),
      nerve: unshaken(),
      turn: null,
      over: 0,
      left: false,
      open: 0,
      legs: [],
      free: at,
    };
    street.harm.clean(r.draw);
    rides.push(r);
    return r;
  };
  /** What he had left there is cleared away. */
  const clears = (r: Ride): void => {
    const k = rides.indexOf(r);
    if (k >= 0) gone(k);
  };
  /** Puts a carriage that he took back into the street. It stands there with its horse and nobody on it. */
  const returns = (r: Ride, { x, y, z, face }: { x: number; y: number; z: number; face: number }): boolean => {
    const draw = r.yard?.slots.pop(),
      dx = Math.cos(face),
      dy = Math.sin(face),
      deck = world.deck(x, y),
      up2 = Number(deck !== null && Math.abs(deck - z) < 1);
    if (draw === undefined || !r.team) return false;
    r.team.sits = [];
    Object.assign(r, {
      draw,
      x,
      y,
      z,
      dx,
      dy,
      path: {
        at: [x - dx * BACK, y - dy * BACK, x + dx * FORE, y + dy * FORE],
        up: [up2, up2],
        far: [0, BACK + FORE],
        pace: [2, 2],
      },
      s: BACK,
      seen: BACK,
      v: 0,
      gap: 99,
      lead: 0,
      wait: 0,
      by: null,
      gates: [],
      legs: [{ ...r.legs[0], end: BACK + FORE }],
      off: 0,
      over: 0,
      slide: 0,
      turn: null,
      hit: undefined,
      eyes: undefined,
      him: false,
      left: true,
      kept: true,
      nerve: { ...r.nerve, does: "left", since: uni.uT.value },
    });
    rides.push(r);
    return true;
  };
  /** Somebody drove into it, at this velocity. */
  const shove = (r: Ride, vx: number, vy: number, stands: number): void => {
    if (!r.free) r.hit = { x: r.hit?.x ?? 0, y: r.hit?.y ?? 0, vx, vy, until: clock + stands };
  };
  /** Somebody heavier leans on it: it stops and goes aside by this much, and finds back to its line later. */
  const nudge = (r: Ride, dx: number, dy: number): void => {
    if (r.free) {
      r.free.x += dx;
      r.free.y += dy;
      r.x += dx;
      r.y += dy;
      return;
    }
    /** Pushed from the front it rolls back on its way and stays there, or it would come forward into him again and again. */
    const back = Math.min(0, dx * r.dx + dy * r.dy),
      gives = Math.min(-back, Math.max(0, r.s + r.rear));
    r.s -= gives;
    dx += r.dx * gives;
    dy += r.dy * gives;
    r.hit = {
      x: (r.hit?.x ?? 0) + dx,
      y: (r.hit?.y ?? 0) + dy,
      vx: 0,
      vy: 0,
      until: Math.max(r.hit?.until ?? 0, clock + GIVES),
    };
    r.x += dx - r.dx * gives;
    r.y += dy - r.dy * gives;
  };
  const parkedRounds = ({ x, y, face, joint, yard, kind }: Parked): Post[] => {
    const base = roundsOf(x, y, face, yard.list[kind]);
    if (joint === undefined) return base;
    const tail = rearOf({ x, y, face }, joint);
    return [...base, ...rowOf(tail.x, tail.y, tail.face, tail)];
  };
  const stand = (): void => standsIn("street", stands());
  /** Puts what is parked on its wheels where it says it stands. */
  const lays = (one: Parked): boolean => {
    const { kind, draw, yard } = one,
      deck = world.deck(one.x, one.y),
      bridge = deck !== null && Math.abs(deck - one.z) < 1,
      on = standsOn(bridge ? world.deck : world.height, one, yard.list[kind]),
      motor = isMotor(yard.list[kind]);
    place
      .makeBasis(stood.set(...on.left), upright.set(...on.up), axis.set(...on.ahead))
      .setPosition(one.x, on.z + (one.lies ? 0.16 : 0.02), -one.y);
    if (one.lies || !motor) place.multiply(ray.makeRotationZ(one.lies ? LIES : LEANS));
    for (const all of [yard.cars, yard.shade]) all.setMatrixAt(draw, place);
    return motor;
  };
  const sets = (one: Parked): void => {
    const { kind, draw, yard } = one,
      motor = lays(one);
    yard.shade.setGeometryIdAt(draw, yard.shadeAt[kind * 2 + 1]);
    if (one.model === bendy.id) {
      one.joint ??= 0;
      yard.shade.setColorAt(draw, tone.set(jointInk(one.joint, false, true), 0, 0, 1) as unknown as THREE.Color);
    }
    yard.cars.setColorAt(
      draw,
      tone.set(
        yard.harm.stain(draw, kind, packed(new THREE.Color(one.paint)), one.harm, place),
        0,
        motor ? (one.bare ? emptied(one.model) : 0) : STEERED,
        one.joint !== undefined
          ? jointInk(one.joint, false, true)
          : !motor
            ? drive(0.5, 0.1)
            : yard === depot
              ? lever(false, 0.5) + DARK
              : -1,
      ) as unknown as THREE.Color,
    );
    if (motor) {
      const { front, rear, wide, tall } = yard.list[kind],
        { model, x, y, z, face, harm } = one;
      one.car = {
        model,
        bare: one.bare,
        x,
        y,
        z,
        face,
        harm,
        kind,
        draw,
        front,
        rear,
        wide,
        tall,
        dx: Math.cos(face),
        dy: Math.sin(face),
        paint: packed(new THREE.Color(one.paint)),
        yard,
      };
    }
    if (one.car && one.joint !== undefined) one.tail = { ...one.car, ...rearOf(one, one.joint) };
    parked.push(one);
    stand();
  };
  /** Leaves a ride standing on its wheels, drawn by the garage it came from. For what he rode himself some room is always left there. */
  const park = (at: Omit<Parked, "kind" | "draw" | "yard">, his = false): Parked | null => {
    const home = housed([street, depot, stable?.yard], at.model),
      draw = home && (his || home.yard.slots.length > HELD) ? home.yard.slots.pop() : undefined;
    if (!home || draw === undefined) return null;
    const one: Parked = { ...at, kind: home.kind, draw, yard: home.yard };
    sets(one);
    return one;
  };
  /** Somebody lifts what is parked: it stands nowhere until he puts it down, and is drawn where he holds it. */
  const lifts = (
    one: Parked,
  ): {
    at: (m: THREE.Matrix4) => void;
    down: (to: { x: number; y: number; z: number; face: number }) => void;
  } | null => {
    const k = parked.indexOf(one),
      { yard, draw, kind } = one;
    if (k < 0) return null;
    if (one === tractor) {
      tractorTaken = true;
      tractor = null;
    }
    parked.splice(k, 1);
    stand();
    yard.shade.setVisibleAt(draw, false);
    yard.cars.setGeometryIdAt(draw, yard.shapeAt[kind * 2]).setVisibleAt(draw, true);
    return {
      at: (m) => {
        yard.cars.setMatrixAt(draw, m);
      },
      down: (to) => {
        sets(Object.assign(one, to, { harm: one.car?.harm ?? one.harm }));
      },
    };
  };
  /** It stands after a crash, and its driver sits there for a moment. If he got out to talk, it waits for him and not for the clock. */
  const settles = (r: Ride): void => {
    if (!r.free) return;
    const [least, most] = crashes.returns.sits,
      until = clock + least + (most - least) * r.own;
    Object.assign(r, {
      v: 0,
      wait: 0,
      over: 0,
      off: 0,
      lost: true,
      free: { ...r.free, m: standing(r.free.m.face) },
      halt: r.halt?.as === "bumped" && r.halt.until > until ? r.halt : { until, as: "bumped" },
    });
  };
  /** Something came into its way back: it stands where it is and looks again. */
  const astray = (r: Ride): void => {
    Object.assign(r, {
      free: { x: r.x, y: r.y, m: standing(Math.atan2(r.dy, r.dx)) },
      turn: null,
      lost: true,
      v: 0,
      wait: 0,
    });
  };
  /** Its driver goes on, if there is a way back to its line. Where all are blocked it stays, and goes when nobody looks. */
  const leaves = (r: Ride): void => {
    if (!r.free || r.left) return;
    const {
        x,
        y,
        m: { face },
      } = r.free,
      back = r.rear * 0.62,
      c = Math.cos(face),
      s = Math.sin(face),
      half = r.wide / 2,
      room = half * TOUCHES,
      parts = [r.rear + half, 0, r.front - half].map((d) => d - back),
      leg = r.legs[0];
    const free2 = ({ x: px, y: py, face: way }: Pose): boolean =>
      parts.every((d) => {
        const qx = px + Math.cos(way) * d,
          qy = py + Math.sin(way) * d;
        return (
          !world.solid(qx, qy) &&
          bare(r, qx, qy, room) &&
          !world.posts(qx, qy, 2).some((o) => Math.hypot(o.x - qx, o.y - qy) < o.r + room)
        );
      });
    const home = homeward(
      { x: x + c * back, y: y + s * back, face },
      (d) => spot(r.path, Math.max(0, d)),
      r.s + back,
      free2,
    );
    if (!home || home.s - back + r.front > (r.path.far.at(-1) ?? 0)) return;
    Object.assign(r, {
      free: undefined,
      lost: undefined,
      halt: undefined,
      wait: 0,
      turn: { way: home.way, k: 0, to: leg.key >> 1, forth: (leg.key & 1) === 1, line: [], home: home.s - back },
    });
  };
  /** The physics has a car look along x, and it is drawn along z. */
  const sinking: Sunk = { at: new THREE.Vector3(), turn: new THREE.Quaternion(), gone: false },
    tilted = (
      one: Sunk,
      at: readonly [number, number, number],
      turn: readonly [number, number, number, number],
    ): void => {
      one.at.set(...at);
      one.turn.set(...turn).multiply(ALONG);
    };
  /** A crash tears a car off its way, whether somebody drives it or it is parked. */
  const slides = (box: object): Slides | null => {
    const r = rides.find((one) => one === box);
    if (r) {
      if (r.fleet !== "cars" || r.team || r.crew || (r.free && !r.lost)) return null;
      const { model, front, rear, wide, x, y, z } = r,
        face = Math.atan2(r.dy, r.dx);
      return {
        model,
        heavy: heft(r),
        front,
        rear,
        wide,
        x,
        y,
        z,
        face,
        vx: r.dx * r.v,
        vy: r.dy * r.v,
        begins: () => {
          r.free = { x, y, m: standing(face) };
          r.hit = undefined;
          r.lost = undefined;
          r.turn = null;
          r.over = 0;
        },
        moves: (nx, ny, turn, vx, vy) => {
          if (r.free) {
            Object.assign(r.free, { x: nx, y: ny });
            Object.assign(r.free.m, { face: turn, vx, vy });
          }
        },
        rests: () => {
          r.sunk = undefined;
          settles(r);
        },
        sinks: (at, turn) => {
          r.sunk ??= { at: new THREE.Vector3(), turn: new THREE.Quaternion(), gone: false };
          tilted(r.sunk, at, turn);
          if (r.free) Object.assign(r.free, { x: at[0], y: -at[2] });
        },
        drowns: () => {
          if (r.sunk) r.sunk.gone = true;
        },
      };
    }
    const p = parked.find((one) => one.car === box || one.tail === box),
      car = p?.car;
    if (!p || !car) return null;
    const { model, front, rear, wide, x, y, z } = car,
      { face } = p;
    return {
      model,
      heavy: heft({ fleet: "cars", model }),
      front,
      rear,
      wide,
      x,
      y,
      z,
      face,
      vx: 0,
      vy: 0,
      begins: () => {
        if (p === tractor) {
          tractorTaken = true;
          tractor = null;
        }
      },
      moves: (nx, ny, turn) => {
        const up = height(nx, ny, (world.deck(nx, ny) ?? -99) > p.z - 1);
        Object.assign(p, { x: nx, y: ny, face: turn, z: up ?? p.z });
        Object.assign(car, { x: nx, y: ny, z: p.z, face: turn, dx: Math.cos(turn), dy: Math.sin(turn) });
        if (p.tail && p.joint !== undefined) Object.assign(p.tail, rearOf(p, p.joint), { z: p.z });
        lays(p);
      },
      rests: () => {
        p.yard.shade.setVisibleAt(p.draw, true);
        lays(p);
      },
      sinks: (at, turn) => {
        tilted(sinking, at, turn);
        Object.assign(p, { x: at[0], y: -at[2], z: at[1] });
        Object.assign(car, { x: p.x, y: p.y, z: p.z });
        p.yard.cars.setMatrixAt(p.draw, place.compose(sinking.at, sinking.turn, ONE));
        p.yard.shade.setVisibleAt(p.draw, false);
      },
      drowns: () => {
        unpark(p);
      },
    };
  };
  const unpark = (one: Parked): void => {
    const k = parked.indexOf(one);
    if (k < 0) return;
    if (one === tractor) {
      tractorTaken = true;
      tractor = null;
    }
    parked.splice(k, 1);
    const { yard, draw } = one;
    yard.harm.clean(draw);
    for (const all of [yard.cars, yard.shade]) all.setVisibleAt(draw, false);
    yard.slots.push(draw);
    stand();
  };
  const lights = {
    at: (x: number, y: number) =>
      (past() ? [] : (signs.get(cellOf(Math.floor(x / GRID), Math.floor(y / GRID))) ?? [])).filter(
        (k) => Math.hypot(x - net.lights[k][0], y - net.lights[k][1]) < net.lights[k][2],
      ),
    green: (k: number, dx: number, dy: number) => green(k, dx, dy, clock),
    red: (k: number, dx: number, dy: number) =>
      lit() && !dark.has(k) && lamp(k, side(net.lights[k][3], dx, dy), clock) === "red",
  };
  /** What the street here allows, in metres a second: null away from every street. */
  const limit = (x: number, y: number): number | null => {
    let best = 12,
      pace: number | null = null;
    for (const k of near.get(`${Math.floor(x / GRID)},${Math.floor(y / GRID)}`) ?? []) {
      const w = ways[k];
      if (w.rank < 0) continue;
      for (let q = 2; q < w.at.length; q += 2) {
        const ax = w.at[q - 2],
          ay = w.at[q - 1],
          dx = w.at[q] - ax,
          dy = w.at[q + 1] - ay,
          t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))),
          d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
        if (d < best) {
          best = d;
          pace = w.pace;
        }
      }
    }
    return pace;
  };
  /** The stop signs at both ends of a way: metres from that end to the line. */
  const signsAt = new Map(
    (net.stops ?? []).filter(([, , light]) => light === -1).map(([way, end, , before]) => [way * 2 + end, before]),
  );
  /** Every street and cycle track beside him, and where on it he is while he goes that way. */
  const streets = (x: number, y: number, dx: number, dy: number): On[] =>
    [...(near.get(`${Math.floor(x / GRID)},${Math.floor(y / GRID)}`) ?? [])].flatMap((k): On[] => {
      const w = ways[k];
      let best: { d: number; right: number; cos: number; s: number } | null = null;
      for (let q = 2; q < w.at.length; q += 2) {
        const ax = w.at[q - 2],
          ay = w.at[q - 1],
          ux = w.at[q] - ax,
          uy = w.at[q + 1] - ay,
          l = Math.hypot(ux, uy) || 1,
          t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / l / l)),
          d = Math.hypot(x - ax - ux * t, y - ay - uy * t);
        if (d < 14 && (!best || d < best.d))
          best = {
            d,
            right: ((x - ax) * uy - (y - ay) * ux) / l,
            cos: (ux * dx + uy * dy) / l,
            s: w.far[q / 2 - 1] + l * t,
          };
      }
      if (!best || Math.abs(best.right) < best.d - 0.5) return [];
      const goes = best.cos > 0.85 ? 1 : best.cos < -0.85 ? -1 : 0,
        line = goes ? signsAt.get(k * 2 + (goes > 0 ? 1 : 0)) : undefined,
        left = goes > 0 ? w.long - best.s : best.s;
      return [{ street: w, right: best.right, goes, sign: line === undefined || left < line ? null : left - line }];
    });
  /** Where something of his can stand at the side of the road nearest to him. */
  const kerb = (x: number, y: number, within: number, wide: number): ReturnType<typeof kerbs> => {
    const i = Math.floor(x / GRID),
      j = Math.floor(y / GRID);
    return kerbs(
      ways,
      new Set([-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => [...(near.get(`${i + a},${j + b}`) ?? [])]))),
      { x, y },
      within,
      wide,
    );
  };
  /** Whether this make can stand in the street. The ploughs are fetched for whoever asks for one. */
  const ready = (model: string): boolean => {
    const home = housed([street, depot, stable?.yard], model);
    if (!home && !past()) wished = true;
    return Boolean(home);
  };
  /** The nearest patrol car that has him in view. It turns its lights on. */
  const patrol = (at: { x: number; y: number }, reach: number): Ride | null => {
    const one =
      rides
        .filter((r) => r.model === manners.patrol.model && Math.hypot(r.x - at.x, r.y - at.y) < reach && views(r, at))
        .sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y))[0] ?? null;
    if (one) one.wails = clock + 9;
    return one;
  };
  /** Everything on wheels near a place, as circles, with the horse before it: nobody walks through a wagon, whether it is parked, waits or rolls. Who rides a bicycle looks out for himself. */
  const posts = (x: number, y: number): readonly Post[] => {
    let out: Post[] | null = null;
    for (const p of parked)
      if (Math.hypot(p.x - x, p.y - y) < 9 + (p.joint === undefined ? 0 : bendy.long / 2))
        (out ??= []).push(
          ...parkedRounds(p).map((c) => ({
            ...c,
            what: isMotor(p.yard.list[p.kind]) ? (past() ? "parked cart" : "parked car") : "parked bike",
          })),
        );
    for (const r of rides) {
      if (r.fleet === "bikes" || r.rider || Math.abs(r.x - x) > 9 || Math.abs(r.y - y) > 9) continue;
      alongOf(r, (out ??= []) as Round[]);
    }
    return out ?? NOWHERE;
  };
  /** The horse of this one breaks loose and runs that way; the driver gets down and walks off, the carriage is left in the street. */
  const unhitch = (r: Ride, way: number): Loose | null => {
    if (!r.team || r.team.gone || !stable) return null;
    const { horse, people } = stable.drives.loosen(r.team, way);
    people.forEach((id, k) => {
      const at2 = beside2(r, (r.wide / 2 + 0.7) * (k ? -1 : 1));
      world.alight?.(
        id,
        { ...at2, z: r.z, face: Math.atan2(at2.y - r.y, at2.x - r.x) },
        { x: r.x - Math.cos(way) * 9, y: r.y - Math.sin(way) * 9 },
        r.model,
      );
    });
    Object.assign(r, { left: true, gates: [], nerve: { ...r.nerve, does: "left", since: uni.uT.value } });
    return horse;
  };
  /** What stands parked, as solid as what drives: nobody walks or drives through it. */
  const stands = (): Standing[] => parked.flatMap((p) => (p.tail && p.car ? [p.car, p.tail] : (p.car ?? [])));
  /** What he drives into, in one word. Of a child on a bicycle nobody speaks. */
  const named = (box: object): string | null => {
    const r = rides.find((one) => one === box);
    return !r
      ? parked.some((p) => p.car === box)
        ? past()
          ? "parked cart"
          : "parked car"
        : null
      : r.rider?.child
        ? ""
        : r.fleet === "bikes" && !r.model.startsWith("motorcycle")
          ? "bike"
          : r.fleet === "carts"
            ? "cart"
            : r.fleet === "buses"
              ? "bus"
              : "car";
  };
  const who = (r: Ride): string => (r.rider ? riders.nameOf(r.rider) : "");
  const make = (model: string): Vehicle | undefined => {
    const home = housed([street, depot, stable?.yard], model);
    return home?.yard.list[home.kind];
  };
  return {
    step,
    rides,
    slides,
    send,
    workTruck: (model: WorkModel) => (workModel(model) ? arrive("cars", true, model) : null),
    released,
    yields,
    unhitch,
    make,
    net,
    dims: (spots: readonly { x: number; y: number }[]): void => {
      dark = new Set(spots.flatMap(({ x, y }) => lights.at(x, y)));
    },
    lights,
    limit,
    streets,
    crossing: (x: number, y: number): boolean => crossings.at(x, y) !== null,
    hoots: (x: number, y: number): void => {
      const r = rides
        .filter((o) => o.rider === null && !o.left && Math.hypot(o.x - x, o.y - y) < 35)
        .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
      if (r) noise.horn(r, uni.uT.value, 0.5, true);
    },
    kerb,
    ready,
    patrol,
    may,
    who,
    take,
    enters,
    returns,
    clears,
    shove,
    nudge,
    named,
    stands,
    parked,
    posts,
    park,
    unpark,
    lifts,
    drawn: street.cars,
  };
};
export type Traffic = Awaited<ReturnType<typeof traffic>>;
