import { z } from "zod";
import { type Net, smoothed } from "../player/route.ts";
import { type Motion, parked } from "../player/move.ts";
import { share } from "../traffic/weight.ts";
import { across, type Bar, NEAR, pops, swings } from "./bar.ts";
import { entries, onward, type Spot, wayTo } from "./lanes.ts";
import {
  ahead,
  along,
  behind,
  bends,
  type Clear,
  dodges,
  fits,
  goes,
  type Hull,
  meets,
  paceOf,
  type Size,
  spares,
  touches,
} from "./pilot.ts";
import raw from "./pursuit.json" with { type: "json" };

const some = z.number().positive(),
  any = z.number().min(0),
  spot = z.tuple([z.number(), z.number()]),
  lines = z.array(z.string().min(1)).min(1),
  CARS = ["rcmp", "ops"] as const;
export const rules = z
  .strictObject({
    why: z.string(),
    balance: z.record(z.string(), z.tuple([some, some]).nullable()),
    /** By leaves: how many cars come, after how many seconds the first is with him, and how many more stand across the road before him. */
    response: z.array(z.strictObject({ cars: z.int().min(0), after: any, blocks: z.int().min(0) })).length(5),
    /** Until another one comes for one that is broken. */ again: some,
    comes: z.strictObject({
      from: some,
      to: some,
      /** Seconds of the way that count as driving. */ drives: some,
      /** Seconds between two. */ apart: some,
    }),
    near: z.strictObject({
      far: some,
      share: some,
      places: z.array(z.strictObject({ name: z.string(), at: spot, car: z.enum(CARS) })),
    }),
    engine: z.strictObject({
      launch: some,
      power: some,
      top: some,
      brake: some,
      back: some,
      grip: some,
      base: some,
      lock: some,
      quick: some,
      loose: some,
    }),
    /** The share of the grip that they dare to use in a bend. */ care: some,
    pace: some,
    /** While they look for him. */ looks: some,
    eyes: some,
    /** So long after they lost sight they still know where he went. */ knows: some,
    /** So long people in the street tell them where he is, until one of them has seen him. */ tells: some,
    plans: some,
    /** Nobody sees him: they look in a circle round the place where he was last seen, which grows by so many metres a second, by leaves up to `most`. In it the leaves fall more slowly, `inside`, and faster, `other`, when he does not look like the one they saw. `notices`: the share of the distance from which they still know him, as he was, with one thing changed, and with two. */
    search: z.strictObject({
      from: some,
      grows: some,
      most: z.array(some).length(5),
      inside: z.array(some).length(5),
      other: some,
      notices: z.tuple([some, some, some]),
    }),
    trail: z.strictObject({ each: some, most: z.int().positive(), joins: some }),
    crew: z.int().positive(),
    /** Two cars across the street, so far ahead of him. The second stands `apart` behind the first and a `lane` beside it; the spikes lie `before` them. */
    bar: z.strictObject({
      from: some,
      apart: some,
      lane: some,
      turned: some,
      before: some,
      /** The second stands so far to the edge. */ in: some,
      long: some,
      lasts: some,
    }),
    /** The tactical unit in one dark van: from so many leaves, so long after them. It stops between `least` and `stops` metres from him when he is slower than `slow`, and one after the other gets out. `vest`: the share of a blow that goes through. */
    tactical: z.strictObject({
      leaves: z.int().min(1),
      after: any,
      model: z.string(),
      paint: z.string().regex(/^#[0-9a-f]{6}$/),
      crew: z.int().min(2),
      pace: some,
      slow: some,
      stops: some,
      least: some,
      each: some,
      vest: some,
      dress: z.strictObject({
        bodies: lines,
        suit: z.string(),
        cut: z.string(),
        cloth: z.string().regex(/^#[0-9a-f]{6}$/),
      }),
    }),
    ram: z.strictObject({
      within: some,
      from: some,
      again: some,
      lasts: some,
      /** How far into his rear quarter it steers. */ lies: some,
      faster: some,
      /** How many push at the same time. */ cars: z.int().positive(),
      /** Nobody pushes so near the War Memorial. */ quiet: some,
    }),
    box: z.strictObject({
      slow: some,
      within: some,
      still: some,
      near: some,
      holds: some,
      /** With a single car beside him it takes longer. */ alone: some,
    }),
    /** Somebody on foot, on a bike or a board: they stop beside him and never touch him. */
    beside: z.strictObject({
      ahead: some,
      left: some,
      room: some,
      stops: some,
      /** So far they go on foot where no car can. */ walks: some,
      again: some,
    }),
    hit: z.strictObject({ bounce: any, spins: some, most: some, stuns: some, breaks: some }),
    says: z.strictObject({ pulls: lines, boxed: lines, popped: lines, tactical: lines, lost: lines }),
  })
  .parse(raw);
export type Rules = typeof rules;
export type Livery = (typeof CARS)[number];

/** `comes`: on its way to where he was last seen. `chases`: behind him. `rams`: at his rear quarter. `boxes`: he is slow, it stands round him. `beside`: he is on foot or on a bike. `blocks`: across the road before him. `searches`: nobody sees him. `leaves`: it is over. `broken`: it stands and steams. */
export type Does = "comes" | "chases" | "rams" | "boxes" | "beside" | "blocks" | "searches" | "leaves" | "broken";
export interface Him extends Hull {
  face: number;
  vx: number;
  vy: number;
  speed: number /** Behind steel, on something light, or on foot. */;
  sits: "car" | "light" | "foot";
  heavy: number /** So high that nobody in a car sees him, or indoors. */;
  gone: boolean /** So near the War Memorial that nobody pushes. */;
  calm: boolean /** The share of the distance from which he is noticed. */;
  seen: number /** A child or a toddler: no tactical unit comes for one. */;
  small?: boolean;
}
export interface Car extends Spot {
  id: number /** How high it stands, where that is known: on a bridge it does not meet who is under it. */;
  z?: number;
  m: Motion;
  size: Size;
  does: Does;
  since: number;
  livery: Livery;
  crew: number;
  out: number;
  sees: boolean;
  looks: number;
  line: Spot[];
  k: number;
  planned: number;
  goal: Spot;
  off: number;
  clear: Clear;
  pushed: number;
  lunged: number;
  stuck: number;
  backs: number /** For how long somebody has stood in its way. */;
  waits: number;
  worn: number;
  blocks: boolean /** Its place in the road block, and whether it stands there. */;
  post: number;
  stands: boolean /** The van of the tactical unit. */;
  squad: boolean /** He is past its road block: it has had its turn. */;
  spent: boolean;
  side: 1 | -1;
}
interface Seen extends Spot {
  vx: number;
  vy: number;
  t: number;
}
export interface Chase {
  cars: Car[];
  made: number;
  level: number /** How many leaves he had before the last ones. */;
  had: number;
  rose: number;
  lost: number;
  sent: number /** When the last road block went up. */;
  barred: number;
  bar: Bar | null /** One of them has had him in view since it began. */;
  met: boolean;
  last: Seen | null;
  trail: Spot[];
  still: number | null;
}
export const begun = (): Chase => ({
  cars: [],
  made: 0,
  level: 0,
  had: 0,
  rose: 0,
  lost: -99,
  sent: -99,
  barred: -99,
  bar: null,
  met: false,
  last: null,
  trail: [],
  still: null,
});
export interface City {
  lanes: Net;
  solid: (
    x: number,
    y: number,
  ) => boolean /** What drives and stands near a place, without him and without this car. */;
  things: (car: Car) => readonly Hull[];
  people: () => readonly Spot[];
  sees: (from: Spot, to: Spot, far: number) => boolean /** Whether he would see it appear there. */;
  inView: (
    p: Spot,
  ) => boolean /** Whether that is a street, where they drive. Paths, stairs, grass and ice are not. Everywhere when nobody says. */;
  street?: (p: Spot) => boolean /** Near the War Memorial nobody closes the street and no tactical unit comes. */;
  solemn?: (p: Spot) => boolean /** Puts one in the street. False when there is no room. */;
  enters: (car: Car) => boolean;
  leaves: (car: Car) => void;
}
/** What a blow does to him: more speed this way, and so much turn a second to the left. `into`: how hard. */
interface Shove {
  vx: number;
  vy: number;
  spin: number;
  into: number;
  car: Car;
}
export interface Out {
  seen: boolean /** They are on their way, and people in the street tell them where he is: nothing is forgotten yet. */;
  told: boolean /** They have just lost him from view and saw which way he turned. */;
  knows: boolean /** Since when he is as good as arrested. */;
  held: number | null;
  shoves: Shove[] /** An officer gets out of these. */;
  gets: Car[] /** He drove over the spikes. */;
  popped: boolean /** What they ran into. */;
  hits: { car: Car; hull: Hull; vx: number; vy: number }[];
  says: keyof Rules["says"] | null;
}

/** Along a wall it scrapes on: so far to the side it still finds room in one step. */
const SLIPS = [0, 0.12, -0.12, 0.3, -0.3];
const SIZE: Size = { front: 2.53, rear: -2.44, wide: 2.1 },
  LOOKS = 0.2,
  STUCK = 1.6,
  WAITS = 2.5,
  BACKS = 1.3,
  FAR = 330,
  TIRED = 60,
  HEAVY = 2400,
  WALL = 0.7,
  /** How far down its line it looks: a little, or it cuts the corners. */ LOOK = { least: 4, each: 0.3 },
  BEHIND = 250,
  LATE = 10,
  WHOLE = 1600,
  LEAD = 0.55;
/** One is on a bridge and the other under it. */
const apart = (car: Car, him: Him): boolean => Math.abs((car.z ?? him.z) - him.z) > 3;
const off = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y);
/** Whether it can drive straight to a place: no wall between here and there. */
export const open = (from: Spot, to: Spot, solid: City["solid"]): boolean => {
  const far = off(from, to),
    n = Math.ceil(far / 1.5);
  for (let k = 1; k <= n; k += 1)
    if (solid(from.x + ((to.x - from.x) * k) / n, from.y + ((to.y - from.y) * k) / n)) return false;
  return true;
};
/** The same for a police car, which does not cut over the grass either, unless it stands on it already. */
const clears =
  (city: City) =>
  (from: Spot, to: Spot): boolean =>
    open(from, to, city.solid) && (!city.street?.(from) || open(from, to, (x, y) => city.street?.({ x, y }) === false));
/** Which police comes, and how much sooner than elsewhere: near the Hill and the stations they are quick. */
export const nearest = (p: Spot, { near }: Rules = rules): { livery: Livery; sooner: number } => {
  const one = near.places
    .map((q) => ({ q, far: Math.hypot(q.at[0] - p.x, q.at[1] - p.y) }))
    .sort((a, b) => a.far - b.far)[0];
  return one && one.far < near.far ? { livery: one.q.car, sooner: near.share } : { livery: "ops", sooner: 1 };
};
const NOBODY = { cars: 0, blocks: 0 };
/** How many should be on their way or with him now: those of this many leaves once their time has come, before that those of the leaves he had. */
export const due = (
  leaves: number,
  had: number,
  since: number,
  sooner: number,
  { response, comes }: Rules = rules,
): { cars: number; blocks: number } => {
  const row = response[Math.min(leaves, response.length) - 1] ?? NOBODY;
  return leaves <= had || since >= Math.max(0, row.after * sooner - comes.drives) ? row : (response[had - 1] ?? NOBODY);
};
export interface Facts {
  leaves: number /** Somebody sees him, or did a moment ago. */;
  known: boolean;
  sees: boolean;
  far: number;
  speed: number;
  sits: Him["sits"];
  calm: boolean /** He comes towards it. */;
  meets: boolean;
  rests: boolean;
  ramming: number;
  blocks: boolean;
  past: boolean;
  broken: boolean;
}
/** What one of them does next. */
export const next = (was: Does, f: Facts, { ram, box, beside }: Rules = rules): Does => {
  if (f.broken) return "broken";
  if (!f.leaves) return "leaves";
  if (f.blocks && !f.past) return "blocks";
  if (!f.known) return was === "comes" ? "comes" : "searches";
  if (f.sits !== "car") return f.far < beside.again && f.sees ? "beside" : f.sees ? "chases" : "comes";
  if (f.speed < box.slow && f.far < box.within) return "boxes";
  if (
    was === "rams"
      ? f.sees && f.far < ram.within * 1.3 && f.speed > ram.from * 0.8 && !f.calm
      : f.sees && f.far < ram.within && f.speed > ram.from && f.rests && f.ramming < ram.cars && !f.calm && !f.meets
  )
    return "rams";
  return f.sees || was === "chases" || was === "rams" || was === "boxes" ? "chases" : "comes";
};
/** A place beside him that goes along with him: so far ahead of his middle and to his left. */
const by = (him: Him, a: number, l: number, t = 0): Spot => ({
  x: him.x + him.vx * t + him.dx * a - him.dy * l,
  y: him.y + him.vy * t + him.dy * a + him.dx * l,
});
/** Where each of them stands when he is slow: before him, behind him, and one on each side. */
const places = (him: Him, size: Size): Spot[] => {
  const w = (him.wide + size.wide) / 2 + 0.9;
  return [
    by(him, him.front - size.rear + 0.6, 0.6),
    by(him, him.rear - size.front - 0.6, 0),
    by(him, 0.6, w),
    by(him, 0.6, -w),
    by(him, him.rear - size.front - 6.5, 1),
  ];
};
/** What a blow gives each of the two. `n` is the way from the car to him, `at` how far ahead of his middle it lands. */
export const blow = (
  closing: number,
  n: Spot,
  at: number,
  him: Him,
  { hit }: Rules = rules,
): { his: Spot; own: Spot; spin: number } => {
  const mine = share(him.heavy, HEAVY),
    push = Math.max(0, closing) * (1 + hit.bounce),
    jx = n.x * push * mine,
    jy = n.y * push * mine,
    turn = at * (him.dx * jy - him.dy * jx);
  return {
    his: { x: jx, y: jy },
    own: { x: -n.x * push * (1 - mine), y: -n.y * push * (1 - mine) },
    spin: Math.max(-hit.most, Math.min(hit.most, turn / hit.spins)),
  };
};
/** So far round the place where he was last seen they look for him. */
export const wide = (since: number, leaves: number, t: number, { search }: Rules = rules): number =>
  Math.min(
    search.most[Math.max(1, Math.min(leaves, search.most.length)) - 1],
    search.from + search.grows * Math.max(0, t - since),
  );
/** The place to which a car drives now, and how fast it may be there: null when it follows its line. */
const aims = (
  car: Car,
  rank: number,
  him: Him,
  t: number,
  { ram, box, beside }: Rules,
): { to: Spot; pace: number } | null => {
  const v = him.vx * him.dx + him.vy * him.dy,
    ex = car.x - him.x,
    ey = car.y - him.y,
    a = ex * him.dx + ey * him.dy,
    l = ey * him.dx - ex * him.dy;
  switch (car.does) {
    case "rams": {
      if (Math.cos(car.m.face) * him.dx + Math.sin(car.m.face) * him.dy < 0) return null;
      const at = him.rear - car.size.front + 1.7,
        w = (him.wide + car.size.wide) / 2,
        there = Math.abs(a - at) < 1.7 && Math.abs(l) < w + 1.6;
      if (there && t - car.pushed > ram.again && t - car.lunged > ram.again) car.lunged = t;
      const lunges = t - car.lunged < ram.lasts,
        aside = a > him.rear - car.size.front - 1 ? Math.sign(l || car.side) : car.side;
      return {
        to: by(him, at + 0.4 * Math.abs(v) * LEAD, aside * (lunges ? ram.lies : w + 0.7), LEAD),
        pace: v + Math.max(-7, Math.min(ram.faster, (at - a) * 1.1 + (lunges ? 1.5 : 0))),
      };
    }
    case "boxes": {
      const all = places(him, car.size),
        to = all[Math.min(rank, all.length - 1)];
      return { to, pace: Math.min(9, Math.sqrt(2 * 4 * Math.max(0, off(car, to) - 0.6))) };
    }
    case "beside": {
      const way =
          Math.hypot(him.vx, him.vy) > 1 ? Math.atan2(him.vy, him.vx) : Math.atan2(him.y - car.y, him.x - car.x),
        slow = Math.hypot(him.vx, him.vy) < 1.5,
        side = rank % 2 ? -car.side : car.side,
        more = slow ? -beside.room - car.size.front : beside.ahead + him.speed;
      const to = {
        x: him.x + Math.cos(way) * more - Math.sin(way) * beside.left * side,
        y: him.y + Math.sin(way) * more + Math.cos(way) * beside.left * side,
      };
      return {
        to,
        pace: slow ? Math.min(9, Math.sqrt(2 * 5 * Math.max(0, off(car, to) - 1))) : Math.min(him.speed + 5, 15),
      };
    }
    default:
      return car.does === "chases" && car.sees && off(car, him) < box.within && him.sits === "car"
        ? {
            to: by(him, him.rear - car.size.front - 3 - rank * 2.5, rank % 2 ? 1.9 : -1.9, LEAD),
            pace: v + Math.max(-6, Math.min(ram.faster, (off(car, him) - 9 - rank * 3) * 0.8)),
          }
        : null;
  }
};
/** Its line to where it wants to go: his own tracks where it is on them, else the lanes of the streets. */
const plans = (chase: Chase, car: Car, him: Him, known: boolean, city: City, { trail }: Rules): Spot[] | null => {
  const reach = Math.max(9, paceOf(car.m) * 0.9);
  if (known && him.sits === "car" && (car.does === "chases" || car.does === "rams")) {
    let best = -1,
      least = trail.joins;
    chase.trail.forEach((p, k) => {
      const far = off(p, car);
      if (far <= least) {
        least = far;
        best = k;
      }
    });
    const joins = best + Math.ceil(reach / trail.each);
    if (best >= 0 && joins < chase.trail.length - 1)
      return smoothed([car.x, car.y, ...chase.trail.slice(joins).flatMap(({ x, y }) => [x, y])], trail.each / 2);
  }
  const line = wayTo(city.lanes, { x: car.x, y: car.y, face: car.m.face }, car.goal, clears(city), reach);
  /** Where the street ends, it stops. */
  if (line && city.street) while (line.length > 2 && !city.street(line[line.length - 1])) line.pop();
  return line;
};
const fresh = (
  id: number,
  p: Spot & { face: number },
  livery: Livery,
  crew: number,
  t: number,
  blocks: boolean,
): Car => ({
  id,
  x: p.x,
  y: p.y,
  m: parked(p.face),
  size: SIZE,
  does: "comes",
  since: t,
  livery,
  crew,
  out: -99,
  sees: false,
  looks: 0,
  line: [],
  k: 0,
  planned: -99,
  goal: p,
  off: 0,
  clear: { off: 0, gap: Infinity, lead: 0 },
  pushed: -99,
  lunged: -99,
  stuck: 0,
  backs: -99,
  waits: 0,
  worn: 0,
  blocks,
  post: 0,
  stands: false,
  squad: false,
  spent: false,
  side: id % 2 ? 1 : -1,
});
/** One more comes, out of a street that he does not see, and rather from where he drives to than from behind. */
const calls = (
  chase: Chase,
  him: Him,
  city: City,
  t: number,
  toss: () => number,
  livery: Livery,
  kind: "car" | "block" | "squad",
  { comes, crew, bar, tactical }: Rules,
): void => {
  const blocks = kind === "block",
    squad = kind === "squad";
  const way = him.speed > 3 ? Math.atan2(him.vy, him.vx) : him.face,
    posts = chase.cars.filter((c) => c.blocks && !c.spent).map((c) => c.post),
    post = posts.includes(0) ? 1 : 0;
  if (blocks && !posts.length) {
    const at = onward(city.lanes, { x: him.x, y: him.y, face: way }, bar.from);
    chase.bar = at && across(at, bar, t);
    if (chase.bar && !chase.bar.posts.every((p) => fits(p, p.face, SIZE, city.solid) && !city.solemn?.(p)))
      chase.bar = null;
  }
  const to = chase.last ?? him,
    front = blocks ? (chase.bar?.posts[post] ?? null) : null;
  if (blocks && !front) {
    chase.barred = t;
    return;
  }
  const all = entries(city.lanes, front ?? to, front ? 25 : comes.from, front ? 90 : comes.to, 14, toss)
    .filter((p) => off(p, him) > comes.from * 0.65 && !city.inView(p))
    .map((p) => ({ p, line: wayTo(city.lanes, p, front ?? to, clears(city)) }))
    .filter((e): e is { p: Spot & { face: number }; line: Spot[] } => e.line !== null)
    .map((e) => ({
      ...e,
      worth: e.line.length * 2 + ((e.p.x - to.x) * him.vx + (e.p.y - to.y) * him.vy < 0 ? BEHIND : 0),
    }))
    .sort((a, b) => a.worth - b.worth);
  for (const { p, line } of all) {
    const car = fresh(chase.made, p, livery, squad ? tactical.crew : crew, t, blocks);
    car.post = post;
    car.squad = squad;
    Object.assign(car, { line, goal: front ?? to, planned: t });
    car.m.vx = Math.cos(p.face) * 10;
    car.m.vy = Math.sin(p.face) * 10;
    if (!city.enters(car)) continue;
    chase.made += 1;
    chase.sent = t;
    if (blocks && post) chase.barred = t;
    chase.cars.push(car);
    return;
  }
};
/** Where it can cut him off: on his street ahead of him, half as far as it is away itself. */
const meetsHim = (lanes: Net, last: Seen, far: number): Spot => {
  const v = Math.hypot(last.vx, last.vy);
  return (
    (v > 6 ? onward(lanes, { ...last, face: Math.atan2(last.vy, last.vx) }, Math.min(110, far * 0.5)) : null) ?? last
  );
};
/** Whether the tactical unit stops here and gets out: he is near, in view and slow, and somebody is still in the van. */
const opens = (car: Car, him: Him, { tactical }: Rules): boolean =>
  car.squad &&
  car.crew > 1 &&
  car.sees &&
  car.does !== "leaves" &&
  car.does !== "broken" &&
  !him.gone &&
  !him.small &&
  !him.calm &&
  him.speed < tactical.slow &&
  off(car, him) < tactical.stops &&
  !apart(car, him);
/** One of them for one step. */
const drives = (
  chase: Chase,
  car: Car,
  rank: number,
  him: Him,
  known: boolean,
  city: City,
  t: number,
  dt: number,
  out: Out,
  r: Rules,
): void => {
  const post = car.blocks ? chase.bar?.posts[car.post] : undefined;
  if (post && !car.stands && off(car, post) < NEAR) {
    const { pose, there } = swings({ x: car.x, y: car.y, face: car.m.face }, post, dt);
    if (city.people().some((p) => off(p, pose) < 3.2) || off(him, pose) < 4) return;
    car.x = pose.x;
    car.y = pose.y;
    car.m.face = pose.face;
    car.m.vx = car.m.vy = 0;
    car.stands = there;
    if (there && chase.bar && chase.bar.laid === null && off(him, chase.bar.strip) > 20) chase.bar.laid = t;
    return;
  }
  const { m, size } = car,
    e = r.engine,
    v = paceOf(m),
    aim = aims(car, rank, him, t, r),
    light = him.sits !== "car";
  const straight = aim && (city.street?.(aim.to) ?? true) && clears(city)(car, aim.to) ? aim : null;
  if (car.does === "broken") {
    goes(e, car, m, ahead([car, { x: car.x + Math.cos(m.face) * 9, y: car.y + Math.sin(m.face) * 9 }], 0, 2), 0, dt);
  } else {
    if (car.stands && car.blocks) car.line = [];
    else if (!straight && (t - car.planned > r.plans || car.k >= car.line.length - 2) && t - car.planned > 0.3) {
      const line = plans(chase, car, him, known, city, r);
      car.planned = t + (car.id % 5) * 0.03;
      if (line && line.length > 1) {
        car.line = line;
        car.k = 0;
      }
    }
    car.k = along(car.line, car.k, car);
    /** Those who are not after him right now go round him too. */
    const inWay =
        him.sits === "car" &&
        !him.gone &&
        car.does !== "boxes" &&
        car.does !== "rams" &&
        (car.does !== "chases" || Math.cos(m.face) * him.vx + Math.sin(m.face) * him.vy < -3),
      all = [
        ...city.things(car),
        ...city
          .people()
          .filter((p) => off(p, car) < 40)
          .map((p) => ({ x: p.x, y: p.y, z: 0, dx: 1, dy: 0, v: 0, front: 0.2, rear: -0.2, wide: 0.5 })),
      ],
      things = inWay ? [...all, him] : all,
      top = car.does === "leaves" ? 11 : car.does === "searches" ? r.looks : r.pace;
    let to: Spot, want: number;
    if (straight) {
      const far = off(car, straight.to),
        line = Array.from(
          { length: Math.max(3, Math.ceil(far / 2)) },
          (_, k, n = Math.max(2, Math.ceil(far / 2) - 1)) => ({
            x: car.x + ((straight.to.x - car.x) * k) / n,
            y: car.y + ((straight.to.y - car.y) * k) / n,
          }),
        );
      car.clear =
        car.does === "boxes"
          ? { off: 0, gap: Infinity, lead: 0 }
          : dodges(line, 0, v, size.wide, 0, things, city.solid);
      to = car.clear.off ? ahead(line, 0, Math.min(far, 5 + Math.max(0, v) * 0.5), car.clear.off) : straight.to;
      want = Math.min(straight.pace, behind(car.clear, size.front, e.brake));
      car.off = 0;
    } else {
      if (car.line.length < 2) {
        to = { x: car.x + Math.cos(m.face) * 9, y: car.y + Math.sin(m.face) * 9 };
        want = 0;
      } else {
        if (Math.floor(t / 0.1) !== Math.floor((t - dt) / 0.1))
          car.clear = dodges(car.line, car.k, v, size.wide, car.off, things, city.solid);
        car.off += Math.max(-4.5 * dt, Math.min(4.5 * dt, car.clear.off - car.off));
        to = ahead(car.line, car.k, LOOK.least + Math.max(0, v) * LOOK.each, car.off);
        want = Math.min(
          top,
          bends(
            car.line,
            car.k,
            v,
            e,
            r.care,
            known && (car.does === "chases" || car.does === "rams") ? Math.max(6, him.speed) : 0,
          ),
          behind(car.clear, size.front, e.brake),
        );
        /** He is where no car goes: it waits at the end of the street. */
        if (city.street?.(car.goal) === false)
          want = Math.min(want, Math.sqrt(2 * 5 * Math.max(0, off(car, car.line[car.line.length - 1]) - 2)));
      }
    }
    if (car.squad)
      want = opens(car, him, r)
        ? 0
        : Math.min(
            want,
            r.tactical.pace,
            him.speed < r.tactical.slow && car.crew < r.tactical.crew && off(car, him) < r.tactical.least * 2
              ? Math.max(0, off(car, him) - r.tactical.least)
              : Infinity,
          );
    want = Math.min(
      want,
      spares(car, m, size, to, city.people(), e.brake),
      light ? spares(car, m, size, to, [him], e.brake, r.beside.room, r.beside.room) : Infinity,
    );
    /** Wedged against something it goes back a little and turns the other way. */
    car.stuck = Math.abs(v) < 0.4 && want > 2 ? car.stuck + dt : Math.max(0, car.stuck - dt);
    if (car.stuck > STUCK || car.waits > WAITS) {
      car.stuck = car.waits = 0;
      car.backs = t;
    }
    car.waits = Math.abs(v) < 0.6 && car.clear.gap < 12 ? car.waits + dt : 0;
    if (t - car.backs < BACKS) want = -4.5;
    goes(e, car, m, to, want, dt);
  }
  const x = car.x + m.vx * dt,
    y = car.y + m.vy * dt,
    people = city.people();
  if (
    Math.hypot(m.vx, m.vy) > 0.05 &&
    (touches(car, { x, y }, m.face, size, people) || (light && touches(car, { x, y }, m.face, size, [him], 0.9)))
  ) {
    m.vx = m.vy = 0;
    return;
  }
  const slip = SLIPS.find((l) =>
    fits({ x: x - Math.sin(m.face) * l, y: y + Math.cos(m.face) * l }, m.face, size, city.solid),
  );
  if (slip !== undefined || !fits(car, m.face, size, city.solid)) {
    car.x = x - Math.sin(m.face) * (slip ?? 0);
    car.y = y + Math.cos(m.face) * (slip ?? 0);
    if (slip) {
      const slows = Math.exp(-1.5 * dt);
      m.vx *= slows;
      m.vy *= slows;
    }
  } else {
    const into = Math.hypot(m.vx, m.vy);
    if (into > r.hit.stuns) {
      car.worn += (into - r.hit.stuns) * WALL;
      m.jolt = 0.9;
    }
    m.vx *= -0.15;
    m.vy *= -0.15;
    car.stuck += 0.6;
  }
  for (const o of city.things(car)) {
    const met = meets(car, m.face, size, o);
    if (!met) continue;
    const closing = -(m.vx - o.dx * o.v) * met.x - (m.vy - o.dy * o.v) * met.y;
    if (fits({ x: car.x + met.x * met.deep, y: car.y + met.y * met.deep }, m.face, size, city.solid)) {
      car.x += met.x * met.deep;
      car.y += met.y * met.deep;
    }
    if (closing <= 0) continue;
    if (closing > 2) out.hits.push({ car, hull: o, vx: -met.x * closing * 0.5, vy: -met.y * closing * 0.5 });
    m.vx += met.x * closing * 0.7;
    m.vy += met.y * closing * 0.7;
  }
  if (light || him.gone || apart(car, him)) return;
  const met = meets(car, m.face, size, him, 0.12);
  if (!met) return;
  const closing = -(m.vx - him.vx) * met.x - (m.vy - him.vy) * met.y,
    { his, own, spin } = blow(closing, { x: -met.x, y: -met.y }, met.at, him, r),
    yields = 1 - share(him.heavy, HEAVY);
  if (
    met.deep > 0.12 &&
    fits(
      { x: car.x + met.x * (met.deep - 0.12) * yields, y: car.y + met.y * (met.deep - 0.12) * yields },
      m.face,
      size,
      city.solid,
    )
  ) {
    car.x += met.x * (met.deep - 0.12) * yields;
    car.y += met.y * (met.deep - 0.12) * yields;
  }
  if (closing < 0.3) return;
  m.vx += own.x;
  m.vy += own.y;
  /** Only what he drives into it with counts as his blow. */
  const mine = Math.max(0, him.vx * met.x + him.vy * met.y);
  if (mine > r.hit.stuns) {
    car.worn += mine * Math.min(2.5, him.heavy / WHOLE);
    m.jolt = Math.max(m.jolt, 0.9);
  }
  car.pushed = t;
  car.lunged = -99;
  out.shoves.push({ vx: his.x, vy: his.y, spin, into: closing, car });
};
/** The whole chase for one step. `also`: whether an officer or a drone sees him. */
export const pursued = (
  chase: Chase,
  him: Him,
  city: City,
  { leaves, also, t, dt, toss }: { leaves: number; also: boolean; t: number; dt: number; toss: () => number },
  r: Rules = rules,
): Out => {
  const out: Out = {
    seen: false,
    told: false,
    knows: false,
    held: null,
    popped: false,
    shoves: [],
    gets: [],
    hits: [],
    says: null,
  };
  if (leaves !== chase.level) {
    if (leaves > chase.level) {
      chase.rose = t;
      chase.had = chase.level;
    }
    if (!chase.level) {
      chase.last = null;
      chase.met = false;
      chase.trail = [];
    }
    chase.level = leaves;
  }
  for (const car of chase.cars) {
    if ((car.looks -= dt) < 0) {
      car.looks = LOOKS;
      car.sees =
        !him.gone &&
        car.does !== "broken" &&
        car.does !== "leaves" &&
        off(car, him) < r.eyes * him.seen &&
        city.sees(car, him, r.eyes * him.seen);
    }
    out.seen ||= car.sees;
  }
  const seen = out.seen || also;
  chase.met ||= out.seen;
  out.told = !chase.met && !him.gone && due(leaves, leaves, 0, 1, r).cars > 0 && t - chase.rose < r.tells;
  if (leaves && (seen || out.told || !chase.last)) chase.last = { x: him.x, y: him.y, vx: him.vx, vy: him.vy, t };
  const known = chase.last !== null && t - chase.last.t < r.knows;
  /** For a moment they know which way he turned; after that only where he was. */
  if (known && chase.last && !seen) Object.assign(chase.last, { x: him.x, y: him.y, vx: him.vx, vy: him.vy });
  out.knows = leaves > 0 && known;
  if (known) {
    const end = chase.trail[chase.trail.length - 1];
    if ((city.street?.(him) ?? true) && (!end || off(end, him) > r.trail.each)) {
      if (end && off(end, him) > r.trail.each * 6) chase.trail = [];
      chase.trail.push({ x: him.x, y: him.y });
      if (chase.trail.length > r.trail.most) chase.trail.shift();
    }
  } else chase.trail = [];
  const { livery, sooner } = nearest(him, r),
    should = due(leaves, chase.had, t - chase.rose, sooner, r),
    on = chase.cars.filter((c) => c.does !== "broken" && c.does !== "leaves" && !c.spent),
    few = on.filter((c) => !c.blocks && !c.squad).length < should.cars,
    none = on.filter((c) => c.blocks).length < should.blocks,
    squad =
      leaves >= r.tactical.leaves &&
      t - chase.rose > r.tactical.after * sooner &&
      !him.small &&
      !him.calm &&
      !chase.cars.some((c) => c.squad);
  if (leaves && t - chase.sent > r.comes.apart && t - chase.lost > r.again * sooner && !him.gone) {
    if (few) calls(chase, him, city, t, toss, livery, "car", r);
    else if (squad) calls(chase, him, city, t, toss, livery, "squad", r);
    else if (none && t - chase.barred > r.again * sooner && him.sits === "car" && him.speed > r.ram.from)
      calls(chase, him, city, t, toss, livery, "block", r);
  }
  const order = [...on].sort((a, b) => Number(a.squad) - Number(b.squad) || off(a, him) - off(b, him)),
    rank = new Map(order.map((c, k) => [c, k]));
  let ramming = on.filter((c) => c.does === "rams").length;
  for (const car of [...chase.cars]) {
    const far = off(car, him),
      way = Math.atan2(car.y - him.y, car.x - him.x),
      past =
        car.blocks &&
        t - car.since > 2 &&
        (far > r.bar.from * 1.6 ||
          !chase.bar ||
          t - chase.bar.since > r.bar.lasts ||
          (far > 25 && Math.cos(way) * him.vx + Math.sin(way) * him.vy < 0) ||
          him.sits !== "car");
    const does = next(
      car.does,
      {
        leaves:
          car.spent ||
          (car.squad
            ? leaves < r.tactical.leaves || him.small
            : (rank.get(car) ?? 0) >= should.cars + should.blocks + 1)
            ? 0
            : leaves,
        known,
        sees: car.sees,
        far,
        speed: him.speed,
        sits: him.sits,
        calm: him.calm,
        meets: Math.cos(car.m.face) * him.vx + Math.sin(car.m.face) * him.vy < -2,
        rests: t - car.pushed > r.ram.again * 0.5,
        ramming: car.squad ? Infinity : ramming,
        blocks: car.blocks,
        past,
        broken: car.worn > r.hit.breaks,
      },
      r,
    );
    if (past) {
      car.blocks = false;
      car.spent = true;
    }
    if (does !== car.does) {
      if (does === "rams") {
        ramming += 1;
        const l = (car.y - him.y) * him.dx - (car.x - him.x) * him.dy;
        car.side =
          Math.abs(l) > 0.6
            ? l > 0
              ? 1
              : -1
            : him.sits === "car" && city.solid(by(him, him.rear, 3.4).x, by(him, him.rear, 3.4).y)
              ? -1
              : 1;
      }
      if (car.does === "rams") ramming -= 1;
      if (does === "chases" && car.does === "comes" && out.says === null) out.says = "pulls";
      if (does === "searches" && out.says === null) out.says = "lost";
      if (does === "broken") chase.lost = t;
      car.does = does;
      car.since = t;
      car.planned = -99;
    }
    const last: Seen = chase.last ?? { x: him.x, y: him.y, vx: 0, vy: 0, t };
    if (does === "searches") {
      if (off(car, car.goal) < 14 || t - car.since < dt * 1.5) {
        const far2 = wide(last.t, leaves, t, r);
        car.goal = entries(city.lanes, last, far2 * 0.4, far2, 1, toss)[0] ?? last;
        car.planned = -99;
      }
    } else if (does === "leaves") {
      if (t - car.since < dt * 1.5 || off(car, car.goal) < 14) {
        car.goal = entries(city.lanes, car, 160, 300, 1, toss)[0] ?? car.goal;
        car.planned = -99;
      }
      if ((far > 60 && !city.inView(car)) || far > FAR) {
        chase.cars.splice(chase.cars.indexOf(car), 1);
        city.leaves(car);
        continue;
      }
    } else if (does === "comes" && t - last.t < r.knows && t - car.planned > r.plans)
      car.goal = meetsHim(city.lanes, last, off(car, last));
    else if (does !== "blocks" && does !== "comes") car.goal = last;
    /** Left behind for good: somebody nearer takes over. */
    const late = does === "comes" && far > r.comes.to && t - car.since > LATE && !city.inView(car);
    if (late || far > FAR * 1.2 || (does === "broken" && t - car.since > TIRED && !city.inView(car))) {
      chase.cars.splice(chase.cars.indexOf(car), 1);
      city.leaves(car);
      continue;
    }
    drives(chase, car, rank.get(car) ?? 0, him, known, city, t, dt, out, r);
    const away = city.street?.(him) === false;
    if (
      (him.sits !== "car" || (him.speed < r.box.still && away)) &&
      !him.gone &&
      !car.squad &&
      car.crew > 1 &&
      far < (away ? r.beside.walks : r.beside.stops) &&
      Math.abs(paceOf(car.m)) < 1.5 &&
      car.sees &&
      t - car.out > r.beside.again
    ) {
      car.crew -= 1;
      car.out = t;
      out.gets.push(car);
    }
    if (opens(car, him, r) && Math.abs(paceOf(car.m)) < 1 && t - car.out > r.tactical.each) {
      if (car.crew === r.tactical.crew) out.says = "tactical";
      car.crew -= 1;
      car.out = t;
      out.gets.push(car);
    }
  }
  if (chase.bar && !chase.cars.some((c) => c.blocks)) chase.bar = null;
  if (
    chase.bar &&
    chase.bar.laid !== null &&
    him.sits === "car" &&
    !him.gone &&
    pops(chase.bar, him, { x: him.x + him.vx * dt, y: him.y + him.vy * dt }, him.wide, r.bar)
  ) {
    out.popped = true;
    out.says = "popped";
  }
  const close = him.gone
      ? []
      : chase.cars.filter(
          (c) =>
            c.does !== "broken" && c.does !== "leaves" && !apart(c, him) && meets(c, c.m.face, c.size, him, r.box.near),
        ),
    stands = leaves > 0 && him.sits === "car" && him.speed < r.box.still && close.length > 0;
  if (!stands) chase.still = null;
  else {
    if (chase.still === null) {
      chase.still = t;
      out.says = "boxed";
    }
    const least = close.length > 1 ? r.box.holds : r.box.alone;
    if (t - chase.still >= least) out.held = chase.still;
  }
  return out;
};
/** Takes one out of it, because he drives it now or because it is gone. */
export const drops = (chase: Chase, car: Car): void => {
  const k = chase.cars.indexOf(car);
  if (k >= 0) chase.cars.splice(k, 1);
};
