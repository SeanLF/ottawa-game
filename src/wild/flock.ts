import { pick } from "../cities/city.ts";
import type { Coat, Shown } from "./draw";
import { type Kind, shapes } from "./loft.ts";
import { eased, type Held, poseOf, type Stance } from "./pose.ts";
import { type Angry, charge, darts, meets, type Mount, rages, type Told } from "./temper.ts";
import { present } from "./away.ts";
import table from "./wild.json" with { type: "json" };

type Pair = readonly number[];
export type On = "lawn" | "water" | "ice" | "square";
export interface Home {
  of: string;
  name: string;
  on: On;
  at: Pair;
  r: number;
  many: Pair;
  months?: readonly number[] /** Where they cross a road, in single file. */;
  path?: readonly Pair[];
}
export interface Look {
  kind: Kind;
  coat: Coat;
  size: Pair;
  share: number /** When some look so, as antlers are not there all year; always, if not said. */;
  months?: readonly number[];
}
type Does = Readonly<Record<string, Pair>>;
/** How the birds of one sort live: when, how many, how shy, how fast and what they do where. */
export interface Habits {
  /** How near he must be for them to be there at all. */ reach: number;
  looks: readonly Look[];
  months: readonly number[];
  hours: Pair;
  cities: Readonly<Record<string, number>>;
  most: number /** So few may be alone; two, if not said. */;
  least?: number /** It does not swim but stands in the water, so deep. */;
  wades?: number /** How far a flock spreads for each of them, and how near two may stand. */;
  wide: number;
  apart: number;
  shy: {
    heads: number;
    walks: number;
    hisses: number /** Faster than so on foot, or on something light, he frightens them; the first has to be more than his walk. */;
    runs: number;
    light: number /** One he walks at so near flutters a few metres on. */;
    bursts: number;
    flees: number;
    rolls: number;
    wheels: number;
    shot: number;
    crash: number;
    lift: number;
    folk: number;
  };
  chase: {
    waits: number;
    long: number;
    most: number;
    gives: number;
    stops: number;
    counts: number;
    rests: number /** With goslings she is angry from so much farther off and goes so much farther. */;
    family: number /** So many times slower to anger in winter. */;
    cold: number /** From how much farther off they mind a bike. */;
    light: number /** How near somebody of the crowd may come, when he runs, and how long she is after him. */;
    folk: number;
    scares: number;
    nips: number;
    peck: {
      near: number;
      every: number /** Of his health, out of a hundred. */;
      takes: number /** On a bike faster than so he falls. */;
      throws: number;
    };
    joins: { most: number; after: number; near: number } /** Where they come down when he shot at them: near him. */;
    back: { from: number; to: number; keeps: number };
  } | null;
  pace: {
    graze: number;
    walk: number;
    away: number;
    hiss: number;
    charge: number;
    swim: number;
    file: number;
    young: number;
  };
  /** What they do on each ground; where there is none they never go. */ does: Readonly<
    Partial<Record<On, Does>> & { night: Does }
  >;
  file: { gap: number; every: Pair; near: number } | null;
  swims: { gap: number; every: Pair } | null;
  flight: {
    hops: Pair;
    from: number;
    to: number;
    keeps: number;
    speed: number;
    high: number;
    over: number;
    late: number;
    tries: number;
    flaps: Pair;
  };
  young: {
    months: readonly number[];
    sizes: readonly number[];
    many: Pair;
    flocks: number;
    near: number;
    kind: Kind;
    coat: Coat;
  } | null;
  skein: {
    months: readonly number[];
    hours: Pair;
    first: Pair;
    every: Pair;
    many: Pair;
    high: Pair;
    speed: number;
    aside: number;
    from: number;
    back: number;
    side: number;
  } | null;
  /** Some of them sail in circles over the place. */ soar?: { many: Pair; round: Pair; high: Pair; speed: number };
  sound: "geese" | "gull" | null;
}
const { ducks, gulls, pigeons, herons, crows, roosts, jays, cardinals, robins, chickadees } = table;
export const birds = {
  geese: table.geese,
  ducks,
  gulls,
  pigeons,
  herons,
  crows,
  roosts,
  jays,
  cardinals,
  robins,
  chickadees,
} as unknown as Readonly<Record<string, Habits>>;
const looksOf = (of: string): readonly { kind: string }[] =>
  (table.beasts as Partial<Record<string, { looks: { kind: string }[] }>>)[of]?.looks ?? [{ kind: of }];
/** The homes of those that are there. */
export const { geese } = birds,
  homes = (table.homes as unknown as readonly Home[]).filter(
    ({ of }) => present(looksOf(of), (l) => l.kind).length > 0,
  );
/** What the birds ask the city. `clear` is the highest roof on the way, `fits` whether one may stand or swim there. */
export interface Ground {
  fits: (x: number, y: number, on: On) => boolean;
  height: (x: number, y: number, on: On) => number | null;
  clear: (ax: number, ay: number, bx: number, by: number) => number;
}
/** He, or a noise: how far off, how fast and whether on something with wheels. */
/** Somebody of the crowd. `shy` lets him step out of her way. */
export interface Passer {
  x: number;
  y: number;
  shy?: { x: number; y: number; dx: number; dy: number; left: number };
}
export interface Near {
  far: number;
  speed: number;
  rides: Mount;
}
export type Fear = "none" | "heads" | "walk" | "fly";
export type Mood =
  "graze" | "look" | "walk" | "sit" | "swim" | "float" | "heads" | "away" | "hiss" | "file" | "fly" | "dabble" | "soar";
interface Flight {
  from: Pair;
  to: Pair;
  at: number;
  long: number;
  high: number;
}
export interface Bird extends Shown {
  coat: Coat;
  tail: Held["tail"];
  mood: Mood;
  until: number;
  goal: Pair;
  v: number;
  parent: Bird | null;
  family: boolean;
  flight: Flight | null;
  still: number /** How far it went since somebody looked at the ground before it. */;
  trod: number /** When it pecked. */;
  bit: number;
}
export interface Flock {
  home: Home;
  on: On;
  birds: Bird[] /** The line they go in, one behind the other, and how far the first has come. */;
  line: { path: readonly Pair[]; s: number; long: number; road: boolean } | null;
  next: number /** The one that goes for him, since when, and when it has had enough. */;
  angry: Angry | null /** He shot at them: they come back at him, once. */;
  grudge: "none" | "comes" | "had";
  cold: boolean /** Who of the crowd is near, and which of them are no children. */;
  folk: readonly Passer[];
  adults: readonly Passer[];
  rests: number;
  close: number;
  gone: boolean;
}
export interface Him extends Near {
  x: number;
  y: number;
  lift: number;
  vx?: number;
  vy?: number /** Where he is no animal goes for him: indoors, and by the War Memorial. */;
  calm?: boolean /** He was thrown and is not up again: she stands over him and waits. */;
  lies?: boolean;
}
type Luck = () => number;
type Spot = Pick<Him, "x" | "y">;
const NEVER: Pair = [600, 900];

export const between = ([a, b]: Pair, luck: Luck): number => a + (b - a) * luck();
/** How afraid they are of him: a slow walker may come near, a runner less, wheels least. */
export const fearOf = (
  {
    heads,
    walks,
    runs,
    light,
    flees,
    rolls,
    wheels,
  }: Pick<Habits["shy"], "heads" | "walks" | "runs" | "light" | "flees" | "rolls" | "wheels">,
  { far, speed, rides }: Near,
): Fear => {
  const flies =
    rides && rides !== "light" ? (speed > rolls ? wheels : walks * 0.5) : speed > (rides ? light : runs) ? flees : 0;
  return far < flies ? "fly" : far < walks ? "walk" : far < Math.max(heads, flies * 1.5) ? "heads" : "none";
};
/** How many live at a place in this month and this city; none when it is not their time. */
export const manyAt = (
  g: Pick<Habits, "months" | "cities" | "most" | "least">,
  { many, months }: Pick<Home, "many" | "months">,
  month: number,
  city: string,
  luck: number,
): number => {
  const share = (months ? (months.includes(month) ? 1 : 0) : g.months[month - 1]) * (pick<number>(g.cities, city) ?? 0);
  return share > 0
    ? Math.min(g.most, Math.max(g.least ?? 2, Math.round((many[0] + (many[1] - many[0]) * luck) * share)))
    : 0;
};
/** What one does next, by the shares of a table, and for how long. */
export const next = (does: Readonly<Record<string, Pair>>, luck: Luck): { mood: Mood; long: number } => {
  const all = Object.entries(does);
  let left = luck() * all.reduce((a, [, [share]]) => a + share, 0);
  for (const [mood, [share, ...long]] of all)
    if ((left -= share) <= 0) return { mood: mood as Mood, long: between(long, luck) };
  const [mood, [, ...long]] = all[all.length - 1];
  return { mood: mood as Mood, long: between(long, luck) };
};
/** A place `s` metres along a line; before its beginning and after its end it goes straight on. */
export const along = (path: readonly Pair[], s: number): { x: number; y: number; face: number } => {
  let left = s;
  for (let k = 1; ; k += 1) {
    const [ax, ay] = path[k - 1],
      [bx, by] = path[k],
      d = Math.hypot(bx - ax, by - ay) || 1;
    if (left <= d || k === path.length - 1)
      return { x: ax + ((bx - ax) * left) / d, y: ay + ((by - ay) * left) / d, face: Math.atan2(by - ay, bx - ax) };
    left -= d;
  }
};
export const longOf = (path: readonly Pair[]): number =>
  path.reduce((a, [x, y], k) => a + (k ? Math.hypot(x - path[k - 1][0], y - path[k - 1][1]) : 0), 0);
const ELSE: Record<On, readonly On[]> = {
  lawn: ["lawn", "water"],
  water: ["water", "lawn"],
  ice: ["ice"],
  square: ["square", "lawn"],
};
/** Where they come down again: for geese 60 to 150 m off, rather away from him than past him. */
export const landing = (
  g: Habits,
  [x, y]: Pair,
  him: Pick<Him, "x" | "y">,
  ground: Pick<Ground, "fits">,
  on: On,
  luck: Luck,
): { x: number; y: number; on: On } | null => {
  const off = Math.atan2(y - him.y, x - him.x),
    { from, to, keeps, tries } = g.flight;
  for (let k = 0; k < tries; k += 1) {
    const a = off + (luck() - 0.5) * Math.PI * (0.8 + (1.2 * k) / tries),
      d = between([from, to], luck),
      px = x + Math.cos(a) * d,
      py = y + Math.sin(a) * d;
    if (Math.hypot(px - him.x, py - him.y) < keeps) continue;
    for (const o of ELSE[on]) if (ground.fits(px, py, o)) return { x: px, y: py, on: o };
  }
  return null;
};
/** Where one is in the air, `u` from 0 to 1 of its way: it climbs steeply, goes level and comes down slowly. */
export const flown = (
  { from, to, high }: Pick<Flight, "from" | "to" | "high">,
  u: number,
): { x: number; y: number; z: number } => {
  const t = Math.max(0, Math.min(1, u)),
    s = t * 0.6 + t * t * (3 - 2 * t) * 0.4,
    up = Math.sin(Math.PI * t ** 0.75);
  return {
    x: from[0] + (to[0] - from[0]) * s,
    y: from[1] + (to[1] - from[1]) * s,
    z: from[2] + (to[2] - from[2]) * t + high * Math.max(0, up),
  };
};
/** The place of the k-th in a V: how far behind the first and how far to the side. */
export const slot = (k: number, { back, side }: { back: number; side: number }): { back: number; side: number } => {
  const rank = Math.ceil(k / 2);
  return { back: rank * back, side: (k % 2 ? 1 : -1) * rank * side };
};

const TAU = Math.PI * 2,
  TURNS = 3,
  LOOKS = 0.15,
  AHEAD = 0.3,
  /** A line goes off when so many stand ready; the others catch up. */ FIRST = 4,
  HELD: Held = { turns: [0, 0, 0], yaw: 0, pitch: 0, sit: 0, open: 0, tail: [0, 0, 0] };
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const hatch = (kind: Kind, coat: Coat, size: number, x: number, y: number, z: number, luck: Luck): Bird => ({
  ...HELD,
  ...poseOf(kind, "stand"),
  kind,
  coat,
  x,
  y,
  z,
  face: luck() * TAU,
  size,
  tint: 0.88 + luck() * 0.24,
  phase: luck() * TAU,
  stride: 0,
  flap: luck() * TAU,
  beat: 0,
  roll: 0,
  aloft: false,
  mood: "look",
  until: 0,
  goal: [x, y],
  v: 0,
  parent: null,
  family: false,
  flight: null,
  still: luck(),
  trod: 1,
  bit: -Infinity,
});
/** Those of this month. */
export const inMonth = (looks: readonly Look[], month: number): Look[] =>
  present(looks, (l) => l.kind).filter(({ months }) => !months || months.includes(month));
/** One of the looks of a sort, by their shares. */
export const lookOf = (looks: readonly Look[], luck: number): Look => {
  let left = luck * looks.reduce((a, l) => a + l.share, 0);
  return looks.find((l) => (left -= l.share) <= 0) ?? looks[0];
};
/** Sets a flock down round a place of its home, with families in spring; null when there is no room, or the ground is not there yet. */
export const settle = (
  g: Habits,
  home: Home,
  many: number,
  month: number,
  ground: Ground,
  luck: Luck,
): Flock | null => {
  const wide = 1 + many * g.wide,
    birds: Bird[] = [],
    centre = ((): Pair | null => {
      for (let k = 0; k < 60; k += 1) {
        const a = luck() * TAU,
          d = Math.sqrt(luck()) * home.r * 0.7,
          x = home.at[0] + Math.cos(a) * d,
          y = home.at[1] + Math.sin(a) * d;
        if (ground.fits(x, y, home.on)) return [x, y];
      }
      return null;
    })();
  if (!centre) return null;
  const { young } = g,
    families =
      young && home.on !== "ice" && young.months.includes(month) ? Math.min(young.flocks, Math.ceil(many / 6)) : 0;
  const lands = ({ kind, coat, size }: Look, [cx, cy]: Pair, r: number, close = 1): Bird | null => {
    for (let k = 0; k < 14; k += 1) {
      const a = luck() * TAU,
        d = Math.sqrt(luck()) * r,
        x = cx + Math.cos(a) * d,
        y = cy + Math.sin(a) * d,
        z = ground.height(x, y, home.on);
      if (
        z !== null &&
        ground.fits(x, y, home.on) &&
        birds.every((b) => Math.hypot(b.x - x, b.y - y) > g.apart * close)
      )
        return hatch(kind, coat, between(size, luck), x, y, z, luck);
    }
    return null;
  };
  for (let k = 0; k < many; k += 1) {
    const mother = lands(k < families ? g.looks[g.looks.length - 1] : lookOf(g.looks, luck()), centre, wide);
    if (!mother) continue;
    birds.push(mother);
    if (k >= families || !young) continue;
    mother.family = true;
    const size = young.sizes[young.months.indexOf(month)],
      child: Look = { kind: young.kind, coat: young.coat, size: [size * 0.94, size * 1.06], share: 1 };
    for (let q = Math.round(between(young.many, luck)); q > 0; q -= 1) {
      const one = lands(child, [mother.x, mother.y], young.near, 0.3);
      if (one) birds.push(Object.assign(one, { parent: mother, family: true }));
    }
    const father = lands(g.looks[0], [mother.x, mother.y], 2.5);
    if (father) birds.push(Object.assign(father, { family: true }));
  }
  if (g.soar)
    for (let k = Math.round(between(g.soar.many, luck)); k > 0; k -= 1) {
      const one = hatch(
        g.looks[0].kind,
        g.looks[0].coat,
        between(g.looks[0].size, luck),
        centre[0],
        centre[1],
        (ground.height(centre[0], centre[1], home.on) ?? 0) + between(g.soar.high, luck),
        luck,
      );
      birds.push(
        Object.assign(one, { mood: "soar", goal: [between(g.soar.round, luck), one.z], aloft: true, open: 1 }),
      );
    }
  return birds.length < (g.least ?? 2)
    ? null
    : {
        home: { ...home, at: centre },
        on: home.on,
        birds,
        line: null,
        next: 0,
        angry: null,
        grudge: "none",
        cold: month === 12 || month <= 2,
        rests: 0,
        close: 0,
        folk: [],
        adults: [],
        gone: false,
      };
};

const STANCES: Record<Mood, Stance> = {
  graze: "graze",
  look: "up",
  walk: "walk",
  sit: "rest",
  swim: "swim",
  float: "swim",
  heads: "up",
  away: "walk",
  hiss: "hiss",
  file: "walk",
  fly: "fly",
  dabble: "dabble",
  soar: "fly",
};
/** One step of a flock: what frightens it, what it does as a whole, then each bird. `told` hears what others want to know. */
export const steps = (
  g: Habits,
  f: Flock,
  dt: number,
  t: number,
  him: Him,
  night: boolean,
  ground: Ground,
  luck: Luck,
  told: Told,
  loud = Infinity,
  his = false,
): void => {
  const { shy, pace, chase } = g,
    near = f.birds.reduce(
      (a, b) => (b.mood === "fly" || b.mood === "soar" ? a : Math.min(a, Math.hypot(b.x - him.x, b.y - him.y))),
      Infinity,
    ),
    low = him.lift < shy.lift;
  const fear =
    loud < shy.shot
      ? "fly"
      : low
        ? fearOf(shy, { far: Math.max(near, him.lift), speed: him.speed, rides: him.rides })
        : "none";
  const water = f.on === "water",
    down = f.birds.filter((b) => b.mood !== "soar"),
    middle = down.reduce<[number, number]>((a, b) => [a[0] + b.x / down.length, a[1] + b.y / down.length], [0, 0]);
  const flees = (b: Bird, from: Spot, quick: boolean): void => {
    const off = Math.atan2(b.y - from.y, b.x - from.x) + (luck() - 0.5) * 0.7,
      d = quick ? 14 : g.shy.walks * (0.6 + luck() * 0.7);
    for (const turn of [0, 0.6, -0.6, 1.3, -1.3]) {
      const goal: Pair = [b.x + Math.cos(off + turn) * d, b.y + Math.sin(off + turn) * d];
      if (ground.fits(goal[0], goal[1], f.on)) {
        b.goal = goal;
        break;
      }
    }
    b.mood = "away";
    b.v = quick ? Math.max(b.v, pace.young) : b.v;
    b.until = t + (quick ? 5 : 2.5 + luck() * 2);
  };
  if (fear === "fly" && down.some((b) => b.mood !== "fly" && !b.family)) {
    f.line = null;
    f.angry = null;
    const comes = !!chase && his && f.grudge === "none" && near < chase.gives * 3,
      spot =
        (comes
          ? landing(
              { ...g, flight: { ...g.flight, ...chase.back } },
              [him.x + (middle[0] - him.x) * 0.01, him.y + (middle[1] - him.y) * 0.01],
              him,
              ground,
              f.on,
              luck,
            )
          : null) ?? landing(g, middle, him, ground, f.on, luck),
      way = Math.atan2(middle[1] - him.y, middle[0] - him.x);
    let k = 0;
    for (const b of down) {
      if (b.mood === "fly") continue;
      if (b.family) {
        flees(b, him, true);
        continue;
      }
      const to = spot
        ? ((): Pair => {
            for (let q = 0; q < 8; q += 1) {
              const a = luck() * TAU,
                d = Math.sqrt(luck()) * (1 + down.length * g.wide * 0.8),
                x = spot.x + Math.cos(a) * d,
                y = spot.y + Math.sin(a) * d;
              if (ground.fits(x, y, spot.on)) return [x, y, ground.height(x, y, spot.on) ?? b.z];
            }
            return [spot.x, spot.y, ground.height(spot.x, spot.y, spot.on) ?? b.z];
          })()
        : [b.x + Math.cos(way) * 380, b.y + Math.sin(way) * 380, b.z + 45];
      const long = Math.hypot(to[0] - b.x, to[1] - b.y),
        high = Math.max(g.flight.high, ground.clear(b.x, b.y, to[0], to[1]) + g.flight.over) + luck() * 2.5;
      b.flight = {
        from: [b.x, b.y, b.z],
        to,
        at: t + (k ? 0.05 + luck() * g.flight.late : 0),
        long: long / g.flight.speed + 1.6,
        high,
      };
      b.mood = "fly";
      k += 1;
    }
    told("up", middle[0], middle[1]);
    if (!f.birds.some((b) => b.family)) {
      f.gone = !spot;
      if (spot) {
        f.on = spot.on;
        f.home = { ...f.home, at: [spot.x, spot.y], path: undefined };
      }
    }
    if (his && chase) f.grudge = comes ? "comes" : "had";
    f.next = t + 60;
  }
  rages(g, f, down, near, dt, t, him, fear, told);
  if (!f.line && t > f.next && fear === "none" && !f.angry && f.birds.every((b) => b.mood !== "fly")) {
    const road = g.file && f.home.path && f.on === "lawn" ? f.home.path : null,
      lead = f.birds[0];
    if (f.next === 0) f.next = t + between((road ? g.file : g.swims)?.every ?? NEVER, luck) * 0.35;
    else if (road) {
      if (Math.hypot(him.x - road[0][0], him.y - road[0][1]) < (g.file?.near ?? 0)) {
        const back =
            Math.hypot(middle[0] - road[0][0], middle[1] - road[0][1]) >
            Math.hypot(middle[0] - road[road.length - 1][0], middle[1] - road[road.length - 1][1]),
          path = back ? [...road].reverse() : road;
        f.line = { path, s: 0, long: longOf(path), road: true };
      } else f.next = t + 5;
    } else if (water && g.swims) {
      for (let k = 0; k < 12 && !f.line; k += 1) {
        const a = luck() * TAU,
          d = Math.sqrt(luck()) * f.home.r,
          end: Pair = [f.home.at[0] + Math.cos(a) * d, f.home.at[1] + Math.sin(a) * d],
          path = [[lead.x, lead.y], end],
          long = longOf(path);
        if (
          long > 12 &&
          Array.from({ length: Math.ceil(long / 3) + 1 }, (_, q) => along(path, Math.min(long, q * 3))).every((p) =>
            ground.fits(p.x, p.y, "water"),
          )
        )
          f.line = { path, s: 0, long, road: false };
      }
      if (!f.line) f.next = t + 8;
    } else f.next = t + 60;
    if (f.line) for (const b of down) b.mood = "file";
  }
  const gap = (water ? g.swims : g.file)?.gap ?? 1;
  if (f.line) {
    const { line } = f,
      waits = down.slice(0, FIRST).some((b, k) => {
        const p = along(line.path, line.s - k * gap);
        return Math.hypot(p.x - b.x, p.y - b.y) > 2.2 && line.s < 0.5;
      });
    if (fear === "walk") {
      f.line = null;
      f.next = t + 20;
      for (const b of f.birds) if (b.mood === "file") b.until = 0;
    } else {
      if (!waits) line.s += (water ? pace.swim : pace.file) * dt;
      if (line.s > line.long + down.length * gap + 1) {
        const [x, y] = line.path[line.path.length - 1];
        f.line = null;
        if (!line.road) f.home = { ...f.home };
        else f.home = { ...f.home, at: [x, y] };
        f.next = t + between((line.road ? g.file : g.swims)?.every ?? NEVER, luck);
        for (const b of down) {
          b.mood = "look";
          b.until = t + luck() * 4;
        }
      }
    }
  }
  for (const b of f.birds) if (b.mood === "soar") sails(g, f, b, dt, t);
  for (const [k, b] of down.entries()) one(g, f, b, k, gap, dt, t, him, fear, night, ground, luck, flees);
};
const /** How quickly a heron stabs at a fish. */ STAB = 13,
  FLAT_SAIL = 0.05,
  /** So near him her wings are open and beat. */ WINGS = 3,
  FEET = 0.6;
/** Round and round on still wings, with a few beats now and then. */
const sails = (g: Habits, f: Flock, b: Bird, dt: number, t: number): void => {
  if (!g.soar) return;
  const [round, high] = b.goal,
    way = b.still > 0.5 ? 1 : -1,
    a = b.still * 40 + (way * t * g.soar.speed) / round,
    beats = Math.sin(t * 0.37 + b.still * 30) > 0.55;
  Object.assign(
    b,
    {
      x: f.home.at[0] + Math.cos(a) * round,
      y: f.home.at[1] + Math.sin(a) * round,
      z: high + 1.4 * Math.sin(t * 0.21 + b.still * 9),
      face: a + (way * Math.PI) / 2,
      roll: way * 0.32,
      flap: b.flap + dt * TAU * g.flight.flaps[1],
      beat: b.beat + ((beats ? 0.5 : FLAT_SAIL) - b.beat) * Math.min(1, dt * 3),
    },
    eased(b, { ...HELD, ...poseOf(b.kind, "fly"), open: 1 }, 6, dt),
  );
};
/** He walks right at one: it flutters a few metres out of his way. One with goslings runs. */
const hops = (g: Habits, f: Flock, b: Bird, t: number, him: Him, ground: Ground, luck: Luck): boolean => {
  if (b.family) return false;
  const off = Math.atan2(b.y - him.y, b.x - him.x);
  for (let k = 0; k < 7; k += 1) {
    const a = off + (luck() - 0.5) * (1 + k * 0.6),
      d = between(g.flight.hops, luck),
      x = b.x + Math.cos(a) * d,
      y = b.y + Math.sin(a) * d;
    if (!ground.fits(x, y, f.on)) continue;
    b.flight = {
      from: [b.x, b.y, b.z],
      to: [x, y, ground.height(x, y, f.on) ?? b.z],
      at: t,
      long: 0.5 + d / (g.flight.speed * 0.6),
      high: 0.5 + d * 0.12,
    };
    b.mood = "fly";
    return true;
  }
  return false;
};
const one = (
  g: Habits,
  f: Flock,
  b: Bird,
  k: number,
  gap: number,
  dt: number,
  t: number,
  him: Him,
  fear: Fear,
  night: boolean,
  ground: Ground,
  luck: Luck,
  flees: (b: Bird, from: Spot, quick: boolean) => void,
): void => {
  const { pace } = g,
    far = Math.hypot(b.x - him.x, b.y - him.y),
    afloat = f.on === "water" && !g.wades;
  if (b.mood === "fly" && b.flight) {
    const { from, to, at, long } = b.flight,
      u = (t - at) / long;
    if (u < 0) {
      Object.assign(b, eased(b, { ...HELD, ...poseOf(b.kind, "up"), sit: afloat ? 1 : 0 }, 12, dt));
      return;
    }
    if (u >= 1) {
      b.flight = null;
      b.mood = "look";
      b.until = t + 2 + luck() * 5;
      b.aloft = false;
      b.beat = 0;
      b.x = to[0];
      b.y = to[1];
      b.z = to[2];
      b.v = 0;
      return;
    }
    const p = flown(b.flight, u),
      slow = flown(b.flight, Math.max(0, u - 0.01)),
      climbs = (p.z - slow.z) / Math.max(0.01, Math.hypot(p.x - slow.x, p.y - slow.y)),
      brakes = u > 0.93,
      way = Math.atan2(to[1] - from[1], to[0] - from[0]);
    Object.assign(
      b,
      eased(
        b,
        { ...HELD, ...poseOf(b.kind, brakes ? "brake" : climbs > 0.25 ? "climb" : "fly"), open: u > 0.985 ? 0.3 : 1 },
        7,
        dt,
      ),
      { x: p.x, y: p.y, z: p.z, aloft: true },
    );
    b.face += wrap(way - b.face) * Math.min(1, dt * 6);
    b.beat = b.beat + ((climbs > 0.1 || brakes ? 0.95 : 0.6) - b.beat) * Math.min(1, dt * 6);
    b.flap += dt * TAU * g.flight.flaps[climbs > 0.1 ? 0 : 1];
    b.stride = 0;
    return;
  }
  if (b.mood !== "hiss" && b.mood !== "file") {
    const passer = b.mood === "away" ? undefined : f.folk.find((p) => Math.hypot(p.x - b.x, p.y - b.y) < g.shy.folk);
    if (fear === "walk" && far < g.shy.bursts && him.speed > pace.young && hops(g, f, b, t, him, ground, luck)) return;
    if (fear === "walk" && far < g.shy.walks * 1.15 && b.mood !== "away") flees(b, him, false);
    else if (passer) flees(b, passer, false);
    else if (fear === "heads" && far < g.shy.heads && (b.mood === "graze" || b.mood === "sit") && luck() < dt * 1.6) {
      b.mood = "heads";
      b.until = t + 2 + luck() * 3;
    } else if (t > b.until) {
      const does = next((night && !afloat ? undefined : g.does[f.on]) ?? g.does.night, luck),
        base = b.parent ?? null,
        [cx, cy] = base ? [base.x, base.y] : f.home.at,
        r = base && g.young ? g.young.near : 1 + f.birds.length * g.wide * 1.1,
        a = luck() * TAU,
        d = Math.sqrt(luck()) * r,
        goal: Pair = [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
      b.mood = does.mood;
      b.until = t + does.long;
      if (does.mood === "walk" || does.mood === "swim") {
        if (ground.fits(goal[0], goal[1], f.on)) b.goal = goal;
        else b.mood = afloat ? "float" : "graze";
      }
      if (base && !afloat && base.mood === "sit") b.mood = "sit";
    }
    if (
      b.parent &&
      g.young &&
      Math.hypot(b.parent.x - b.x, b.parent.y - b.y) > g.young.near * 1.6 &&
      b.mood !== "away"
    ) {
      b.mood = afloat ? "swim" : "walk";
      b.goal = [b.parent.x, b.parent.y];
      b.until = t + 1;
    }
  }
  const { mood } = b,
    hold: Held = { ...HELD, ...poseOf(b.kind, STANCES[mood]), sit: afloat || mood === "sit" ? 1 : 0 };
  let want = 0,
    way = b.face,
    /** She stops before his feet, however fast she came. */ most = Infinity;
  if (mood === "file" && f.line) {
    const p = along(f.line.path, f.line.s - k * gap),
      d = Math.hypot(p.x - b.x, p.y - b.y);
    want = Math.min(afloat ? 0.9 : 1.1, d * 1.6);
    if (d > 0.12) way = Math.atan2(p.y - b.y, p.x - b.x);
    else way = p.face;
  } else if (mood === "hiss") {
    const at = f.angry?.at ?? him,
      d = Math.hypot(at.x - b.x, at.y - b.y),
      to = meets(b, at, pace.charge),
      dart = darts(b, t);
    way = Math.atan2(to.y - b.y, to.x - b.x);
    want = charge(pace, d, g.chase?.stops ?? 1);
    most = Math.max(0, d - FEET) * 9;
    if (dart) Object.assign(hold, poseOf(b.kind, "peck"));
    hold.open = d < WINGS || want > pace.hiss * 1.5 ? 0.85 : 0.34 + 0.1 * Math.sin(t * 5);
  } else if (mood === "walk" || mood === "away" || mood === "swim") {
    const dx = b.goal[0] - b.x,
      dy = b.goal[1] - b.y,
      d = Math.hypot(dx, dy);
    way = Math.atan2(dy, dx);
    want =
      mood === "away"
        ? b.v > pace.away * 1.2
          ? pace.young
          : pace.away
        : mood === "swim"
          ? pace.swim
          : b.parent
            ? pace.walk * 1.6
            : pace.walk;
    if (d < 0.3) {
      want = 0;
      b.until = Math.min(b.until, t + 0.2);
    }
  } else if (mood === "graze") {
    want = pace.graze;
    hold.yaw = 0.5 * Math.sin(t * 0.7 + b.still * 40);
    way = b.face + 0.35 * Math.sin(t * 0.23 + b.still * 50) * dt;
    hold.turns[1] += 0.1 * Math.sin(t * 6 + b.still * 9);
  } else if (mood === "heads")
    hold.yaw = Math.max(-1.2, Math.min(1.2, -wrap(Math.atan2(him.y - b.y, him.x - b.x) - b.face)));
  else hold.yaw = (mood === "sit" ? 0.4 : 0.9) * Math.sin(t * 0.5 + b.still * 60) * Math.sin(t * 0.21 + b.still * 30);
  const turn = wrap(way - b.face),
    turns = (mood === "hiss" ? 2.5 : 1) * TURNS * dt,
    beats = mood === "hiss" && hold.open > 0.5;
  b.beat += ((beats ? 0.8 : 0) - b.beat) * Math.min(1, dt * 7);
  if (beats) b.flap += dt * TAU * g.flight.flaps[0];
  b.face += Math.max(-turns, Math.min(turns, turn));
  b.v = Math.min(most, b.v + ((Math.abs(turn) > 1.2 ? want * 0.25 : want) - b.v) * Math.min(1, dt * 5));
  if (b.v > 0.02) {
    const x = b.x + Math.cos(b.face) * b.v * dt,
      y = b.y + Math.sin(b.face) * b.v * dt;
    b.trod += b.v * dt;
    const looks = mood !== "file" && b.trod > LOOKS;
    if (looks) b.trod = 0;
    const goes = (x2: number, y2: number): boolean =>
      ground.fits(x2, y2, f.on) || (mood === "hiss" && ground.fits(x2, y2, "square"));
    if (
      !looks ||
      goes(b.x + Math.cos(b.face) * AHEAD, b.y + Math.sin(b.face) * AHEAD) ||
      (mood !== "hiss" && !ground.fits(b.x, b.y, f.on))
    ) {
      b.x = x;
      b.y = y;
      b.z = ground.height(x, y, f.on) ?? b.z;
    } else {
      b.trod = 1;
      b.v = 0;
      if (mood === "graze") b.face += 1.2 * dt;
      else if (mood !== "hiss") b.until = 0;
    }
    b.phase += (b.v * dt * TAU) / (shapes[b.kind].stride * b.size * (1 + b.v * 0.22));
  }
  b.stride = afloat ? 0 : Math.min(1, b.v / (shapes[b.kind].stride * 0.9));
  b.aloft = f.on === "water";
  Object.assign(
    b,
    eased(
      b,
      hold,
      mood === "hiss" ? (darts(b, t) ? 24 : 9) : mood === "heads" ? 6 : mood === "dabble" && g.wades ? STAB : 3,
      dt,
    ),
  );
};
