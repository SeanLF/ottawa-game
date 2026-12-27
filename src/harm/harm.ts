import { z } from "zod";
import raw from "./harm.json" with { type: "json" };

const amount = z.number().positive();
/** What a blow does to a car. Speeds in m/s, lengths in metres; a thin thing is a post or a trunk. */
export const rows = z
  .strictObject({
    least: amount,
    most: amount.int(),
    joins: amount,
    high: amount,
    rim: amount,
    deep: z.strictObject({ each: amount, most: amount }),
    wide: z.strictObject({ from: amount, each: amount, most: amount }),
    thin: z.strictObject({ deep: amount, wide: amount }),
    hood: z.strictObject({ from: amount, back: amount, high: amount, tall: amount, each: amount, most: amount }),
    glass: z.strictObject({ from: amount, reach: amount, each: amount, high: amount }),
    shot: amount,
    bumper: z.strictObject({ at: amount, third: amount, times: amount.int() }),
    /** In dollars. */ costs: z.strictObject({
      least: amount,
      most: amount,
      dent: amount,
      deep: amount,
      pane: amount,
      bumper: amount,
      hole: amount,
    }),
  })
  .parse(raw);
/** A place on the car as its model has it: to its left, up, ahead. */
export type Spot = readonly [left: number, up: number, ahead: number];
/** Where it is pushed in, which way and how far, how wide that is, and how much of the paint is gone there. */
interface Dent {
  at: Spot;
  push: Spot;
  wide: number;
  bare: number;
}
export interface Pane {
  low: Spot;
  high: Spot;
}
/** What a car has suffered. It is never changed, only replaced, so whoever draws it sees at once that it is another. `panes`: one bit for each broken window. `loose`: the bumper hangs, and still holds on its left (1) or right (-1). `open`: one bit for each window that is down. */
export interface Harm {
  dents: readonly Dent[];
  panes: number;
  open?: number;
  loose: { front: number; rear: number };
  blows: { front: number; rear: number };
}
export interface Shell {
  front: number;
  rear: number;
  wide: number;
  tall: number;
}
/** `from`: the side it comes from, in radians to the left of where the car points. */
export interface Blow {
  from: number;
  into: number;
  thin?: boolean;
}
export const WHOLE: Harm = { dents: [], panes: 0, loose: { front: 0, rear: 0 }, blows: { front: 0, rear: 0 } };
const PANES = 23;

const length = (a: Spot): number => Math.hypot(...a),
  off = ({ low, high }: Pane, p: Spot): number => Math.hypot(...p.map((v, k) => Math.max(low[k] - v, 0, v - high[k])));
/** Where a blow from that side meets the outline of the car. */
export const rim = (
  { front, rear, wide }: Shell,
  from: number,
): { left: number; ahead: number; end: "front" | "rear" | null } => {
  const c = Math.cos(from),
    s = Math.sin(from),
    half = wide / 2 - rows.rim,
    lengthways = c > 0 ? front / Math.max(c, 1e-6) : rear / Math.min(c, -1e-6),
    across = half / Math.max(Math.abs(s), 1e-6),
    far = Math.min(lengthways, across);
  return { left: s * far, ahead: c * far, end: lengthways <= across ? (c > 0 ? "front" : "rear") : null };
};
/** A second blow to the same place pushes it in further; the smallest dent goes when there are too many. */
const dented = (dents: readonly Dent[], one: Dent): Dent[] => {
  const k = dents.findIndex((d) => Math.hypot(...d.at.map((v, q) => v - one.at[q])) < rows.joins);
  if (k < 0) return [...dents, one].sort((a, b) => length(b.push) - length(a.push)).slice(0, rows.most);
  const had = dents[k],
    both = had.push.map((v, q) => v + one.push[q] * 0.6) as [number, number, number],
    long = length(both),
    less = Math.min(1, rows.deep.most / Math.max(long, 1e-6));
  return dents.map((d, q) =>
    q === k
      ? {
          at: had.at,
          push: [both[0] * less, both[1] * less, both[2] * less],
          wide: Math.max(had.wide, one.wide),
          bare: Math.min(1, had.bare + one.bare * 0.6),
        }
      : d,
  );
};
const broken = (panes: readonly Pane[], had: number, at: Spot, reach: number): number =>
  panes.slice(0, PANES).reduce((all, pane, k) => (off(pane, at) < reach ? all | (1 << k) : all), had);
export const struck = (
  had: Harm | undefined,
  shell: Shell,
  panes: readonly Pane[],
  { from, into, thin = false }: Blow,
): Harm | undefined => {
  if (into < rows.least) return had;
  const { dents, panes: gone, loose, blows } = had ?? WHOLE,
    { left, ahead, end } = rim(shell, from),
    { deep, wide, hood, glass, bumper } = rows,
    depth = Math.min(deep.most, (into - rows.least * 0.5) * deep.each * (thin ? rows.thin.deep : 1)),
    broad = Math.min(wide.most, wide.from + into * wide.each) * (thin ? rows.thin.wide : 1),
    bare = Math.min(1, 0.35 + into * 0.045);
  const push: Spot = end ? [0, 0, end === "front" ? -depth : depth] : [-Math.sign(left) * depth, 0, 0],
    aside = shell.wide * 0.24,
    at = end && !thin ? [left * 0.5 + aside, left * 0.5 - aside] : [left],
    next = at.reduce<readonly Dent[]>(
      (all, x, k) =>
        dented(all, {
          at: end ? [x, rows.high, ahead] : [left, rows.high * 1.25, ahead],
          push: k ? [push[0] * 0.75, 0, push[2] * 0.75] : push,
          wide: broad,
          bare,
        }),
      dents,
    );
  const lifts =
    end === "front" && into > hood.from && shell.tall < hood.tall
      ? dented(next, {
          at: [left * 0.5, shell.tall * hood.high, ahead - hood.back],
          push: [0, Math.min(hood.most, (into - hood.from * 0.5) * hood.each), 0],
          wide: 0.42,
          bare: 0.1,
        })
      : next;
  const knocks = end ? { ...blows, [end]: blows[end] + (into >= bumper.third ? 1 : 0) } : blows,
    hangs = end !== null && !loose[end] && (into >= bumper.at || knocks[end] >= bumper.times);
  return {
    dents: lifts,
    panes:
      into < glass.from
        ? gone
        : broken(
            panes,
            gone,
            [left, shell.tall * glass.high, ahead],
            glass.reach + (into - glass.from) * glass.each + (end ? Math.abs(ahead) * 0.35 : 0),
          ),
    loose: hangs && end ? { ...loose, [end]: left > 0 ? -1 : 1 } : loose,
    blows: knocks,
  };
};
/** A bullet or a bat on a window breaks that one. Elsewhere it leaves the mark that others draw. */
export const pierced = (
  had: Harm | undefined,
  panes: readonly Pane[],
  at: Spot,
  reach = rows.shot,
): Harm | undefined => {
  const was = (had ?? WHOLE).panes,
    now = broken(panes, was, at, reach);
  return now === was ? had : { ...(had ?? WHOLE), panes: now };
};

/** The windows of a model: pieces of glass that hang together. Each corner gets the number of its window from 1 on, 0 where there is no glass. */
export const glazed = (
  places: ArrayLike<number>,
  glass: (corner: number) => boolean,
  corners: ArrayLike<number>,
): { panes: Pane[]; of: Uint8Array } => {
  const up = new Map<string, string>(),
    count = places.length / 3,
    key = (k: number): string => [0, 1, 2].map((q) => Math.round(places[k * 3 + q] * 500)).join(),
    top = (a: string): string => {
      let at = a;
      for (let next = up.get(at) ?? at; next !== at; next = up.get(at) ?? at) at = next;
      return at;
    },
    of = new Uint8Array(count),
    sizes = new Map<string, { low: number[]; high: number[]; all: number[] }>();
  for (let k = 0; k < corners.length; k += 3) {
    const [a, b, c] = [corners[k], corners[k + 1], corners[k + 2]];
    if (![a, b, c].every(glass)) continue;
    for (const v of [b, c]) {
      const [p, q] = [top(key(v)), top(key(a))];
      if (p !== q) up.set(p, q);
    }
  }
  for (let k = 0; k < count; k += 1) {
    if (!glass(k)) continue;
    const own = top(key(k)),
      p = [0, 1, 2].map((q) => places[k * 3 + q]),
      o = sizes.get(own) ?? { low: [...p], high: [...p], all: [] };
    p.forEach((v, q) => {
      o.low[q] = Math.min(o.low[q], v);
      o.high[q] = Math.max(o.high[q], v);
    });
    o.all.push(k);
    sizes.set(own, o);
  }
  const all = [...sizes.values()].sort((a, b) => b.all.length - a.all.length).slice(0, PANES);
  all.forEach((o, n) => {
    for (const k of o.all) of[k] = n + 1;
  });
  return { panes: all.map(({ low, high }) => ({ low: low as unknown as Spot, high: high as unknown as Spot })), of };
};
const middle = ({ low, high }: Pane): Spot => [0, 1, 2].map((k) => (low[k] + high[k]) / 2) as unknown as Spot;
/** The same window in the rougher model of the car that is drawn from afar. */
export const nearest = (panes: readonly Pane[], to: Pane): number => {
  const at = middle(to),
    far = panes.map((p) => Math.hypot(...middle(p).map((v, k) => v - at[k])));
  return far.indexOf(Math.min(...far));
};
/** Laminated glass only cracks and stays where it is: the one in front of the driver. */
export const cracks = (pane: Pane): boolean => pane.high[0] - pane.low[0] > 0.6 && middle(pane)[2] > 0;

/** A car somewhere in the city. Its way is a direction or an angle, as its owner keeps it. */
export interface Car {
  x: number;
  y: number;
  z: number;
  model: string;
  dx?: number;
  dy?: number;
  face?: number;
  harm?: Harm;
}
/** The outline and the windows of each model, filled in when it is loaded. */
export const models = new Map<string, { shell: Shell; panes: readonly Pane[] }>();
/** Where a window has just broken, null for his own car: whoever makes the sounds takes them out. */
export const shards: ({ x: number; y: number } | null)[] = [];
export const splinters = (had: Harm | undefined, now: Harm | undefined, at: { x: number; y: number } | null): void => {
  if ((had?.panes ?? 0) !== (now?.panes ?? 0)) shards.push(at);
};
/** What it costs to make it good again, with so many bullet holes in the paint. */
export const costOf = (harm: Harm | undefined, holes: number): number => {
  const { least, most, dent, deep, pane, bumper, hole } = rows.costs,
    { dents, panes, loose } = harm ?? WHOLE;
  let gone = 0;
  for (let left = panes; left; left &= left - 1) gone += 1;
  const sum =
    dents.reduce((n, { push }) => n + dent + length(push) * deep, 0) +
    gone * pane +
    ((loose.front ? 1 : 0) + (loose.rear ? 1 : 0)) * bumper +
    holes * hole;
  return Math.round(Math.min(most, Math.max(least, sum)) / 50) * 50;
};
/** The vehicles he has harmed since somebody last asked, for the bill. */
export const wronged: { car: Car; by: "shot" | "blow" | "crash" }[] = [];
const wayOf = ({ dx, dy, face = 0 }: Car): number => (dx === undefined || dy === undefined ? face : Math.atan2(dy, dx));
/** Something drove into this car from where `by` is. */
export const dents = (car: Car, by: { x: number; y: number }, into: number, thin = false): void => {
  const model = models.get(car.model),
    had = car.harm;
  if (!model) return;
  car.harm = struck(had, model.shell, model.panes, {
    from: Math.atan2(by.y - car.y, by.x - car.x) - wayOf(car),
    into,
    thin,
  });
  splinters(had, car.harm, { x: car.x, y: car.y });
};
/** Something hit it at this place: east, north, up. True when a window broke. */
export const breaks = (car: Car, [x, y, z]: readonly [number, number, number], reach?: number): boolean => {
  const model = models.get(car.model),
    had = car.harm,
    way = wayOf(car),
    c = Math.cos(way),
    s = Math.sin(way),
    dx = x - car.x,
    dy = y - car.y;
  if (model) car.harm = pierced(had, model.panes, [dy * c - dx * s, z - car.z, dx * c + dy * s], reach);
  splinters(had, car.harm, { x, y });
  return car.harm !== had;
};
