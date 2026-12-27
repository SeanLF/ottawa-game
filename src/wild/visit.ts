import { known } from "../chrome/known.ts";
import { awake, beasts, birth, type Beast, type Habits, type Pack, type Range } from "./beasts.ts";
import type { Home, Passer } from "./flock.ts";
import { shapes } from "./loft.ts";

type Spot = Readonly<{ x: number; y: number }>;
/** A place in the search from which one sort of animal is to be seen: where he stands and where he looks. */
export interface Lookout {
  of: string;
  says: string;
  at: Spot;
  see: Spot;
}
/** `far`: how far he is from it. `nears`: the map carries him to it. `landed`: since when he stands there. */
export interface Visit {
  place: Lookout;
  far: number;
  nears: boolean;
  landed: number | null;
  met: boolean;
  told: boolean;
}
/** What can hide an animal from him. */
export interface View {
  posts: (
    x: number,
    y: number,
    room: number,
  ) => readonly { x: number; y: number; r: number; low?: boolean; fence?: boolean }[];
  solid: (x: number, y: number) => boolean;
  height: (x: number, y: number) => number | null;
}

const COMES = 80,
  EYES = 1.6,
  BACK = 1,
  STEP = 1.5,
  /** Nothing that stands so far from the line is in the way: a trunk may carry a wide crown. */ OPEN = 8,
  LEAST = 2.2,
  /** A tree so far behind it still hangs over it. */ BEHIND = 6,
  DEEP = [25, 35] as const,
  TURNS = [0, 0.12, -0.12, 0.24, -0.24, 0.36, -0.36, 0.5, -0.5],
  AWAY = [29, 27.5, 31],
  ASIDE = 0.75,
  /** This share of the room between two of them is sideways as he sees them, so that none hides another. */ BESIDE = 0.5;
/** How far from the place he may go before the visit is over. */
export const STAYS = 14;
const afar = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y),
  way = (a: Spot, b: Spot): number => Math.atan2(b.y - a.y, b.x - a.x);
export const lookouts: readonly Lookout[] = known.flatMap(({ wild, name, at, see }) => {
  const of = Object.keys(beasts).find((k) => beasts[k].looks.some(({ kind }) => kind === wild));
  return of ? [{ of, says: name.split(" (")[0], at: { x: at[0], y: at[1] }, see: { x: see[0], y: see[1] } }] : [];
});
/** Whether he is on a visit. Only the map brings him to one, and it lasts as long as he stays there. */
export const visiting = (was: Visit | null, him: Spot, carried: boolean, t: number): Visit | null => {
  if (!carried)
    return !was || afar(him, was.place.at) > STAYS
      ? null
      : { ...was, far: afar(him, was.place.at), landed: was.landed ?? t };
  const place = lookouts.find(({ at }) => afar(him, at) < COMES);
  if (!place) return null;
  const far = afar(him, place.at);
  return was?.place === place && was.landed === null
    ? { ...was, far, nears: far < was.far }
    : { place, far, nears: false, landed: null, met: false, told: false };
};
/** How many metres are free beside the line from his eyes to a back there; 0 when he cannot see it. */
export const clearTo = ({ posts, solid, height }: View, a: Spot, b: Spot): number => {
  const long = afar(a, b),
    ux = (b.x - a.x) / long,
    uy = (b.y - a.y) / long,
    from = height(a.x, a.y),
    to = height(b.x, b.y);
  if (from === null || to === null) return 0;
  for (let d = STEP; d < long; d += STEP) {
    const x = a.x + ux * d,
      y = a.y + uy * d,
      z = height(x, y);
    if (z === null || solid(x, y) || z > from + EYES + ((to + BACK - from - EYES) * d) / long) return 0;
  }
  return posts((a.x + b.x) / 2, (a.y + b.y) / 2, long / 2 + OPEN + BEHIND).reduce((least, p) => {
    const along = (p.x - a.x) * ux + (p.y - a.y) * uy,
      off = Math.abs((p.x - a.x) * uy - (p.y - a.y) * ux) - p.r;
    return p.low || p.fence || along < 1 || along > long + BEHIND ? least : Math.min(least, Math.max(0, off));
  }, OPEN);
};
/** Whether most of them stand before him in open view. */
export const inView = ({ all }: Pick<Pack, "all">, { at, see }: Lookout, view: View): boolean =>
  all.filter((s) => {
    const far = afar(s, at),
      off = way(at, s) - way(at, see);
    return (
      far > DEEP[0] - 5 &&
      far < DEEP[1] + 7 &&
      Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < ASIDE &&
      clearTo(view, at, s) >= LEAST / 2
    );
  }).length *
    2 >
  all.length;
/** Sets a family down before him, where the view is most open, with their heads up and turned to him; null when there is no such place. */
export const meets = (
  h: Habits,
  home: Home,
  { at, see }: Lookout,
  many: number,
  ground: Range,
  view: View,
  folk: readonly Passer[],
  t: number,
  luck: () => number,
): Pack | null => {
  const all: Beast[] = [],
    ahead = way(at, see),
    apart = -shapes[h.looks[0].kind].body[0][0] * 2.4;
  const fits = (p: Spot): boolean => {
    const far = afar(p, at);
    return (
      far > Math.max(DEEP[0], h.shy.flees * 1.1) &&
      far < DEEP[1] &&
      ground.fits(p.x, p.y) &&
      !folk.some((q) => afar(p, q) < h.shy.folk + 2) &&
      all.every((s) => {
        const room = s.size < 0.7 ? apart / 2 : apart,
          off = way(at, p) - way(at, s);
        return afar(p, s) > room && Math.abs(Math.sin(off)) * far > room * BESIDE;
      })
    );
  };
  let middle: Spot | null = null,
    most = -Infinity;
  for (const turn of TURNS)
    for (const far of AWAY) {
      const p = { x: at.x + Math.cos(ahead + turn) * far, y: at.y + Math.sin(ahead + turn) * far };
      if (!fits(p)) continue;
      const open = clearTo(view, at, p),
        worth = open - Math.abs(turn) * 2;
      if (open >= LEAST && worth > most) {
        most = worth;
        middle = p;
      }
    }
  if (!middle) return null;
  const centre = middle,
    born = birth(h, ground, all, luck);
  const some = (c: Spot, r: number): Spot | null => {
    for (let k = 0; k < 30; k += 1) {
      const a = luck() * Math.PI * 2,
        d = Math.sqrt(luck()) * r,
        p = { x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d };
      if (fits(p) && clearTo(view, at, p) >= LEAST) return p;
    }
    return null;
  };
  for (let k = 0; k < many; k += 1)
    born(many > 1 ? (h.looks[k] ?? null) : null, k ? some(centre, h.wide * 0.8) : centre);
  const { young } = h;
  if (young)
    for (const m of all.filter((s) => s.coat === young.of && luck() < young.share))
      born(
        { kind: m.kind, coat: m.coat as Habits["looks"][number]["coat"], size: young.size, share: 1 },
        some(m, young.near),
        m,
      );
  for (const s of all) {
    const side = luck() < 0.5 ? 1 : -1,
      off = side * (0.7 + luck() * 0.4);
    Object.assign(s, { face: way(s, at) + off, yaw: off, act: "look", until: t + 5 + luck() * 6 });
  }
  return all.length ? { home: { ...home, at: [centre.x, centre.y], r: 4 }, all, folk: [] } : null;
};
/** The hour at which they come out, if it is not their time now. */
export const comesAt = ({ hours }: Pick<Habits, "hours">, hour: number): number | null =>
  awake(hours, hour) ? null : hours[0];
