import { wrap } from "../../base/core/angle-wrap.ts";
import { eased, type Held, poseOf, type Stance } from "./animal-poses.ts";
import type { Shown } from "./animal-renderer.ts";
import { shapes } from "./animal-shapes.ts";
import { between, type Him, type Home, type Look, lookOf, next, type Passer } from "./birds.ts";
import table from "./wild.json" with { type: "json" };

type Pair = readonly number[];
type Luck = () => number;
type Spot = Readonly<{ x: number; y: number }>;
type Act =
  "walk" | "graze" | "look" | "sit" | "rummage" | "swim" | "float" | "flee" | "warn" | "dive" | "huff" | "leave";
export interface Habits {
  reach: number;
  looks: readonly Look[];
  months: readonly number[];
  hours: Pair;
  cities: Readonly<Record<string, number>>;
  most: number;
  least: number;
  on: readonly ("lawn" | "square" | "water")[];
  wide: number;
  shy: {
    looks: number;
    flees: number;
    runs: number;
    fast: number;
    folk: number;
    shot: number;
    crash: number;
    lift: number;
  };
  pace: { walk: number; flee: number };
  runs: Pair;
  hops: Pair;
  swings: number;
  does: Readonly<Record<string, Pair>>;
  bins?: number;
  warns?: boolean;
  dives?: Pair;
  huffs?: {
    long: Pair;
    near: number;
  };
  young?: { of: string; share: number; size: Pair; near: number };
}
export const beasts = table.beasts as unknown as Readonly<Record<string, Habits>>;
export interface Range {
  fits: (x: number, y: number) => boolean;
  height: (x: number, y: number) => number | null;
  bins: (x: number, y: number, room: number) => readonly Spot[];
}
export interface Beast extends Shown {
  tail: Held["tail"];
  act: Act;
  until: number;
  goal: Pair;
  v: number;
  foot: number;
  still: number;
  trod: number;
  deep: number;
  bin: Spot | null;
  mother: Beast | null;
}
export interface Pack {
  home: Home;
  all: Beast[];
  folk: readonly Passer[];
}
export type Tells = (what: "slap" | "rummage" | "huff", x: number, y: number) => void;

const TAU = Math.PI * 2,
  HELD: Held = { turns: [0, 0, 0], yaw: 0, pitch: 0, sit: 0, open: 0, tail: [0, 0, 0] },
  CLEAR = 14,
  STRIDE = 2.5,
  LOOKS = 0.2,
  NEAR = 16,
  ARM = 0.52,
  SINKS = 1,
  FATHOM = 0.9,
  REACH = 0.32,
  SWAY = 5,
  HASTE = 1.7;
const STANCES: Record<Act, Stance> = {
  walk: "walk",
  graze: "graze",
  look: "up",
  sit: "rest",
  rummage: "rummage",
  swim: "swim",
  float: "swim",
  flee: "run",
  warn: "warn",
  dive: "dive",
  huff: "warn",
  leave: "walk",
};
const afar = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y);
export const awake = ([from, to]: Pair, hour: number): boolean =>
  from <= to ? hour >= from && hour < to : hour >= from || hour < to;
export const shyOf = ({ shy }: Habits, him: Him): number =>
  him.lift > shy.lift ? 0 : shy.flees * (him.speed > shy.fast || (him.rides && him.speed > 1) ? shy.runs : 1);
const opens = ({ fits }: Pick<Range, "fits">, { x, y }: Spot, way: number, far: number): number => {
  for (let d = STRIDE; d <= far; d += STRIDE)
    if (!fits(x + Math.cos(way) * d, y + Math.sin(way) * d)) return d - STRIDE;
  return far;
};
export const escape = (
  ground: Pick<Range, "fits">,
  s: Spot,
  from: Spot,
  far: number,
  luck: Luck,
): { way: number; far: number } => {
  const off = Math.atan2(s.y - from.y, s.x - from.x) + (luck() - 0.5) * 0.5;
  let best = { way: off, far: 0 },
    most = -Infinity;
  for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9]) {
    const open = opens(ground, s, off + turn, far),
      worth = open - Math.abs(turn) * far * 0.22;
    if (worth > most) {
      most = worth;
      best = { way: off + turn, far: open };
    }
  }
  return best;
};
export const birth =
  (h: Habits, ground: Range, all: Beast[], luck: Luck) =>
  (look: Look | null, p: Spot | null, mother: Beast | null = null): void => {
    const { kind, coat, size } = look ?? lookOf(h.looks, luck()),
      z = p && ground.height(p.x, p.y);
    if (p && z !== null)
      all.push({
        ...HELD,
        ...poseOf(kind, "stand"),
        kind,
        coat,
        ...p,
        z,
        foot: z,
        face: luck() * TAU,
        size: between(size, luck),
        tint: 0.9 + luck() * 0.2,
        phase: 0,
        stride: 0,
        flap: 0,
        beat: 0,
        roll: 0,
        lean: 0,
        aloft: h.on.includes("water"),
        act: "look",
        until: luck() * 3,
        goal: [p.x, p.y],
        v: 0,
        still: luck(),
        trod: 1,
        deep: 0,
        bin: null,
        mother,
      });
  };
export const settles = (h: Habits, home: Home, many: number, ground: Range, him: Spot, luck: Luck): Pack | null => {
  const all: Beast[] = [],
    some = (cx: number, cy: number, r: number, tries: number): Spot | null => {
      for (let k = 0; k < tries; k += 1) {
        const a = luck() * TAU,
          d = Math.sqrt(luck()) * r,
          p = { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d };
        if (afar(p, him) > CLEAR && ground.fits(p.x, p.y) && ground.height(p.x, p.y) !== null) return p;
      }
      return null;
    },
    centre = some(home.at[0], home.at[1], home.r, 40);
  if (!centre) return null;
  const born = birth(h, ground, all, luck);
  for (let k = 0; k < many; k += 1) born(null, some(centre.x, centre.y, h.wide, 14));
  const { young } = h;
  if (young)
    for (const m of all.filter((s) => s.coat === young.of && luck() < young.share))
      born(
        { kind: m.kind, coat: m.coat as Look["coat"], size: young.size, share: 1 },
        some(m.x, m.y, young.near, 14),
        m,
      );
  return all.length ? { home, all, folk: [] } : null;
};
const goes = (h: Habits, p: Pack, s: Beast, t: number, him: Him, ground: Range, luck: Luck): void => {
  const { act, long } = ((): { act: Act; long: number } => {
      const { mood, long } = next(h.does, luck);
      return s.mother && afar(s, s.mother) > (h.young?.near ?? 0) * 1.5
        ? { act: "walk" as Act, long }
        : { act: mood as Act, long };
    })(),
    [cx, cy, wide] =
      s.mother && h.young
        ? [s.mother.x, s.mother.y, h.young.near]
        : [p.home.at[0], p.home.at[1], h.wide + p.home.r * 0.6];
  Object.assign(s, { act, until: t + long, bin: null });
  if (act !== "walk" && act !== "swim") return;
  const bins = h.bins && luck() < h.bins ? ground.bins(s.x, s.y, NEAR) : [],
    bin = bins[Math.floor(luck() * bins.length)];
  if (bin) {
    const a = Math.atan2(s.y - bin.y, s.x - bin.x);
    Object.assign(s, { bin, goal: [bin.x + Math.cos(a) * ARM, bin.y + Math.sin(a) * ARM], until: t + 30 });
    return;
  }
  for (let k = 0; k < 8; k += 1) {
    const a = luck() * TAU,
      d = Math.sqrt(luck()) * wide,
      goal = { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d },
      far = afar(goal, s);
    if (afar(goal, him) > shyOf(h, him) * 1.4 && opens(ground, s, Math.atan2(goal.y - s.y, goal.x - s.x), far) >= far) {
      s.goal = [goal.x, goal.y];
      s.until = t + 40;
      return;
    }
  }
  s.act = act === "swim" ? "float" : "look";
};
export const prowls = (
  h: Habits,
  p: Pack,
  dt: number,
  t: number,
  him: Him,
  ground: Range,
  luck: Luck,
  told: Tells,
  loud = Infinity,
): void => {
  const shy = shyOf(h, him),
    wet = h.on.includes("water"),
    quick = him.speed > h.shy.fast || (him.rides && him.speed > 1);
  for (const s of p.all) {
    const far = afar(s, him),
      bold = s.act === "huff" || s.act === "leave",
      calm = s.act !== "flee" && s.act !== "dive" && !bold,
      passer = calm ? p.folk.find((q) => afar(q, s) < h.shy.folk) : undefined,
      mate =
        calm && !h.warns
          ? p.all.find((q) => q !== s && (q.act === "flee" || q.act === "dive") && afar(q, s) < h.wide * 2.5)
          : undefined,
      bang = loud < h.shy.shot;
    if (
      (calm && (far < shy || passer || mate || bang)) ||
      (bold && (bang || far < shy * (quick ? 1 : (h.huffs?.near ?? 1))))
    ) {
      const from = far < shy || !passer ? him : passer;
      if (h.dives) {
        Object.assign(s, { act: "dive", until: t + between(h.dives, luck) });
        told("slap", s.x, s.y);
        const out = escape(ground, s, from, between(h.runs, luck), luck);
        s.goal = [s.x + Math.cos(out.way) * out.far, s.y + Math.sin(out.way) * out.far];
      } else if (h.huffs && calm && !bang && !quick && far > shy * h.huffs.near) {
        Object.assign(s, { act: "huff", until: t + between(h.huffs.long, luck), bin: null });
        told("huff", s.x, s.y);
      } else if (h.warns && !bang) Object.assign(s, { act: "warn", until: t + 2.5 });
      else {
        const out = escape(ground, s, from, between(h.runs, luck), luck);
        Object.assign(s, {
          act: out.far > 1 ? "flee" : "look",
          until: t + 6,
          bin: null,
          goal: [s.x + Math.cos(out.way) * out.far, s.y + Math.sin(out.way) * out.far],
        });
      }
    } else if (
      calm &&
      s.act !== "look" &&
      s.act !== "warn" &&
      s.act !== "swim" &&
      s.act !== "float" &&
      far < h.shy.looks &&
      him.lift < h.shy.lift &&
      luck() < dt * 0.7
    )
      Object.assign(s, { act: "look", until: t + 2 + luck() * 4 });
    else if (t > s.until) {
      if (s.act === "huff") {
        const out = escape(ground, s, him, between(h.runs, luck), luck);
        Object.assign(s, {
          act: "leave",
          until: t + 40,
          goal: [s.x + Math.cos(out.way) * out.far, s.y + Math.sin(out.way) * out.far],
        });
      } else if (s.act === "flee" || s.act === "leave") Object.assign(s, { act: "look", until: t + 3 + luck() * 5 });
      else if (s.act === "dive") Object.assign(s, { act: "float", until: t + 4 + luck() * 6 });
      else goes(h, p, s, t, him, ground, luck);
    }
    one(h, s, dt, t, him, far, wet, ground, told, luck);
  }
};
const one = (
  h: Habits,
  s: Beast,
  dt: number,
  t: number,
  him: Him,
  far: number,
  wet: boolean,
  ground: Range,
  told: Tells,
  luck: Luck,
): void => {
  const { act } = s,
    dx = s.goal[0] - s.x,
    dy = s.goal[1] - s.y,
    left = Math.hypot(dx, dy),
    runs = act === "flee",
    moves = (runs || act === "leave" || act === "walk" || act === "swim" || act === "dive") && left > 0.25,
    hold: Held = {
      ...HELD,
      ...poseOf(s.kind, STANCES[act]),
      sit: act === "sit" || act === "rummage" || act === "huff" ? 1 : 0,
    };
  if (!moves && act === "walk" && s.bin) Object.assign(s, { act: "rummage", until: t + 6 + luck() * 14 });
  else if (!moves && (runs || act === "leave" || act === "walk" || act === "swim")) s.until = Math.min(s.until, t);
  const at =
      act === "warn"
        ? Math.atan2(s.y - him.y, s.x - him.x)
        : act === "huff"
          ? Math.atan2(him.y - s.y, him.x - s.x)
          : s.act === "rummage" && s.bin
            ? Math.atan2(s.bin.y - s.y, s.bin.x - s.x)
            : moves
              ? Math.atan2(dy, dx) + (runs ? h.swings * Math.sin(t * SWAY + s.still * 30) : 0)
              : s.face,
    turn = wrap(at - s.face),
    turns = (runs ? 9 : act === "warn" ? 5 : 2.6) * dt;
  s.face += Math.max(-turns, Math.min(turns, turn));
  const want = !moves
    ? 0
    : (runs ? h.pace.flee : act === "dive" ? h.pace.flee * 0.6 : h.pace.walk * (act === "leave" ? HASTE : 1)) *
      (Math.abs(turn) > 1.2 ? 0.3 : 1);
  s.v += (want - s.v) * Math.min(1, dt * (runs ? 5 : 3));
  if (s.v > 0.02) {
    s.trod += s.v * dt;
    const looks = s.trod > LOOKS;
    if (looks) s.trod = 0;
    const ahead = s.v * 0.12 + 0.25,
      blocked =
        looks &&
        !s.bin &&
        ground.fits(s.x, s.y) &&
        !ground.fits(s.x + Math.cos(s.face) * ahead, s.y + Math.sin(s.face) * ahead);
    if (blocked) {
      s.v = 0;
      s.trod = 1;
      if (runs) {
        const out = escape(ground, s, him, 12, luck);
        s.goal = [s.x + Math.cos(out.way) * out.far, s.y + Math.sin(out.way) * out.far];
        if (out.far > 1) s.face = out.way;
      } else s.until = Math.min(s.until, t);
    } else {
      s.x += Math.cos(s.face) * s.v * dt;
      s.y += Math.sin(s.face) * s.v * dt;
      s.foot = ground.height(s.x, s.y) ?? s.foot;
    }
    s.phase += (s.v * dt * TAU) / (shapes[s.kind].stride * s.size + s.v * REACH);
  }
  const { stride } = shapes[s.kind],
    fast = Math.min(1, (s.v / h.pace.flee) * 1.2),
    going = Math.min(1, s.v / (h.pace.walk * 0.8)),
    leap = (h.hops[0] + (h.hops[1] - h.hops[0]) * fast) * going;
  s.deep = Math.max(0, Math.min(1, s.deep + (act === "dive" && t < s.until - 0.4 ? dt : -dt) * SINKS));
  Object.assign(s, {
    stride: wet ? 0.6 * going : Math.min(1.35, s.v / (stride * 0.9)),
    z: s.foot + leap * Math.max(0, Math.sin(s.phase)) - s.deep * FATHOM,
  });
  hold.pitch += (leap * 0.9 * Math.cos(s.phase)) / Math.max(0.3, stride);
  if (act === "look")
    hold.yaw =
      far < h.shy.looks
        ? Math.max(-1.3, Math.min(1.3, -wrap(Math.atan2(him.y - s.y, him.x - s.x) - s.face)))
        : 0.9 * Math.sin(t * 0.5 + s.still * 60) * Math.sin(t * 0.21 + s.still * 30);
  if (act === "graze") hold.turns[1] += 0.1 * Math.sin(t * 5 + s.still * 9);
  if (act === "rummage") {
    hold.turns[1] += 0.22 * Math.sin(t * 4 + s.still * 9);
    hold.yaw = 0.35 * Math.sin(t * 1.7 + s.still * 20);
    if (far < NEAR && luck() < dt * 0.25) told("rummage", s.x, s.y);
  }
  Object.assign(s, eased(s, hold, runs || act === "dive" ? 10 : 4, dt));
};
