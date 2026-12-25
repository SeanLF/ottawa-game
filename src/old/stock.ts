import { type Ring, type Side, type Spot } from "../houses/outline.ts";
import { roll, shifted } from "../houses/learn.ts";
import type { Lot } from "../houses/lot.ts";
import { type Row, rows, type Unit } from "../houses/shape.ts";
import stock from "./stock.json" with { type: "json" };
import dated from "./years.json" with { type: "json" };

type Use = "shop" | "home" | "back";
/** A piece of ground for one house: its front from a to b with the street on the right, and how far it reaches back. */
export interface Plot { a: Spot; b: Spot; deep: number; use: Use; seed: number; /** Which kind of house, 0 to 1: neighbours lie far apart. */ like: number }
/** Where chimneys stand on a house: metres along its front, metres behind it, and how high over its base they reach. */
export type Stack = readonly [along: number, behind: number, top: number];
const CIVIC = 5, built = new Map(Object.entries(dated.built).map(([own, year]) => [Number(own), year])), kept = new Set(Object.values(stock.stays).flat()), { lots } = stock;
/** Did a landmark stand in the 1890s, or does it stay although it is younger? */
export const stood = (own: number): boolean => kept.has(own) || (built.get(own) ?? Infinity) <= stock.until;
/** A landmark that is not there in the 1890s. Those without a footprint of their own, such as a statue or a station door, go unless they are named. */
export const missing = ({ own, file }: { own: readonly number[]; file: string }): boolean => (own.length ? !own.some(stood) : !stock.stands.some((s) => file.endsWith(s)));
const { town } = stock, wave = (a: number): number => Math.sin(a * 3 + 1) * 0.5 + Math.sin(a * 7 + 4) * 0.3 + Math.sin(a * 13) * 0.2;
/** Is a place inside the town of that time? Its edge is ragged. */
export const inTown = (x: number, y: number): boolean => { const dx = x - town.at[0], dy = y - town.at[1]; return Math.hypot(dx, dy) < town.reach + town.ragged * wave(Math.atan2(dy, dx)); };
/** Do people keep shops here? */
export const trades = (x: number, y: number): boolean => Math.hypot(x - town.core[0], y - town.core[1]) < town.trade;
/** Does a building of today make room for houses of the 1890s? */
export const goes = ({ own, kind, top, area, at }: Pick<Lot, "own" | "kind" | "top" | "area" | "at">): boolean => {
  if (stood(own)) return false;
  if (!area) return true; // no wall of it reaches the ground: a covered way over a street
  if (!inTown(...at)) return true;
  const year = built.get(own), { block } = stock;
  if (year !== undefined && year > stock.fits) return true;
  return top > stock.tall || area > (kind === CIVIC ? stock.hall : stock.wide) || (year === undefined && kind !== CIVIC && top > block.tall && area > block.wide);
};

const long = ({ a, b }: Side) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** Even and odd crossings, so that a court in the middle of a building counts as outside. */
const within = (sides: readonly Side[], x: number, y: number): boolean => { let inside = false; for (const { a, b } of sides) if (a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) inside = !inside; return inside; };
/** Is a place on a plot, `less` metres inside its edge? */
export const on = ({ a, b, deep }: Plot, x: number, y: number, less = 0): boolean => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, u = (x - a[0]) * ux + (y - a[1]) * uy, v = (y - a[1]) * ux - (x - a[0]) * uy; return u > less && u < l - less && v > less && v < deep - less; };
interface Asked { /** Is there a street in front of this side? */ street: (side: Side) => boolean; /** Does something else stand here? */ taken: (x: number, y: number) => boolean; /** Is this a place for shops? */ trade: (x: number, y: number) => boolean; seed: number }
const STEP = 0.5, IN = [1.2, 3.6], EVEN = 0.5;
/** Cuts the footprint of a large building into plots along its edges, the sides at a street first. What is left in the middle is the yard. */
export const plotsOf = (rings: readonly Ring[], { street, taken, trade, seed }: Asked): Plot[] => {
  const low = rings.filter((r) => r.from < 1).flatMap((r) => r.sides), out: Plot[] = [], order = low.filter((s) => long(s) > lots.least).map((side) => ({ side, open: street(side) })).sort((p, q) => Number(q.open) - Number(p.open) || long(q.side) - long(p.side));
  const free = (x: number, y: number): boolean => within(low, x, y) && !out.some((p) => on(p, x, y));
  order.forEach(({ side, open }, n) => {
    const l = long(side), ux = (side.b[0] - side.a[0]) / l, uy = (side.b[1] - side.a[1]) / l, at = (u: number, v: number): Spot => [side.a[0] + ux * u - uy * v, side.a[1] + uy * u + ux * v];
    const clear = (u: number): boolean => IN.every((v) => free(...at(u, v))) && !taken(...at(u, -0.9)) && !taken(...at(u, 2));
    const runs: [number, number][] = [];
    for (let k = 0, from = -1; k <= Math.floor(l / STEP); k += 1) { const good = k * STEP + STEP / 2 < l && clear(k * STEP + STEP / 2); if (good && from < 0) from = k * STEP; if (!good && from >= 0) { runs.push([from, Math.min(l, k * STEP)]); from = -1; } }
    for (const [from, to] of runs) {
      if (to - from < lots.least) continue;
      const mid = at((from + to) / 2, -1), shops = open && trade(...mid), use: Use = shops ? "shop" : open ? "home" : "back", count = Math.max(1, Math.round((to - from) / lots[use])), parts = Array.from({ length: count }, (_, k) => 1 + EVEN * (roll(seed + n * 3.7, k + from) - 0.5)), all = parts.reduce((s, p) => s + p, 0);
      let u = from;
      parts.forEach((p, k) => {
        const wide = ((to - from) * p) / all, own = seed + n * 13.1 + (u + 1) * 0.37, apart = use === "home" && wide > 6.8 && roll(own, 4) < 0.6 ? lots.gap : 0, u0 = u + apart, u1 = u + wide - apart, m = (u0 + u1) / 2;
        u += wide;
        let thick = 0;
        while (thick < 26 && within(low, ...at(m, thick + 0.5))) thick += 0.5;
        const most = thick < lots.thin ? thick : thick / 2 + 0.5, deep = [thick < lots.thin ? thick : 0, ...(use === "back" ? lots.yard : lots.deep)].find((d) => d > 4 && d <= most && [u0 + 0.3, m, u1 - 0.3].every((q) => [d / 2, d - 0.3].every((v) => free(...at(q, v)) && !taken(...at(q, v)))));
        if (deep && (use === "shop" || roll(own, 9) > town.empty)) out.push({ a: at(u0, 0), b: at(u1, 0), deep, use, seed: own + k, like: (roll(seed, n + 0.5) + k * 0.618) % 1 });
      });
    }
  });
  return out;
};

interface Model { many: number; stack: number; floors: number[]; each: number; tones: string[]; row: Row }
const modelled = (use: Use): Model[] => stock.kinds[use].map(({ many, stack, floors, each, tones, face, roof }) => ({ many, stack, floors, each, tones, row: rows.parse([{ own: 0, sure: 1, faces: [{ on: 0, ...face }], roof, pictures: [{ on: 0, file: "", credit: "", line: [0, 0, 1, 0] }] }])[0] })), models: Record<Use, Model[]> = { shop: modelled("shop"), home: modelled("home"), back: modelled("back") };
const one = <T,>(list: readonly T[], dice: number): T => list[Math.min(list.length - 1, Math.floor(dice * list.length))];
const byMany = <T extends { many: number }>(list: readonly T[], dice: number): T => { let left = dice * list.reduce((s, m) => s + m.many, 0); return list.find((m) => (left -= m.many) < 0) ?? list[0]; };
const fronts = (wide: number, tone: string, dice: number): Unit[] => {
  const shop = (door: Unit["door"]): Unit => ({ kind: "shop", wide: 2.6, n: 1, tone, door }), up: Unit = { kind: "door", wide: 1, n: 1, tone, door: "none" };
  return wide > 11 ? [shop("middle"), up, shop("middle")] : wide > 7 ? (dice < 0.5 ? [shop("middle"), up] : [up, shop("middle")]) : [shop(dice < 0.5 ? "left" : "right")];
};
/** The house for a plot, as src/houses reads one off a photograph, with its height and its chimneys. */
export const houseOf = ({ a, b, deep, use, seed, like }: Plot): { row: Row; top: number; stacks: Stack[] } => {
  const wide = Math.hypot(b[0] - a[0], b[1] - a[1]), model = byMany(models[use], like), [face] = model.row.faces, tone = shifted(one(model.tones, roll(seed, 22)), 0.92 + 0.16 * roll(seed, 23), 0.06 * (roll(seed, 24) - 0.5)), [least, most] = model.floors, storeys = least + Math.round(roll(seed, 25) * (most - least));
  const board = one(stock.boards, roll(seed, 26)), paint = one(stock.boards.slice(0, 3).concat("#5a3a22", "#6f6a58"), roll(seed, 27)), steep = model.row.roof, tall = steep.form === "flat" ? 0 : Math.min(steep.tall, (steep.form === "gable" && steep.ridge === "across" ? wide : deep) * 0.55), first = face.ground.tall + 0.25 * (roll(seed, 28) - 0.5), top = first + storeys * model.each + face.top + (face.cornice?.tall ?? 0) * 0.6 + tall + 0.35 * roll(seed, 29);
  const front = { ...face, aged: true, wall: { ...face.wall, tone }, ground: { ...face.ground, tall: first, ...(use === "shop" ? { units: fronts(wide, paint, roll(seed, 30)), sign: board } : { units: roll(seed, 31) < 0.5 ? face.ground.units : [...face.ground.units].reverse() }) }, floors: storeys ? [{ ...face.floors[0], n: storeys }] : [], porch: wide > 5 && wide < 12 ? face.porch : undefined, bays: wide > 6 && storeys ? face.bays : undefined };
  const row: Row = {
    ...model.row,
    faces: [front],
    roof: { ...steep, tall, tone: shifted(steep.tone, 0.85 + 0.3 * roll(seed, 32), 0) },
    pictures: [{ on: 0, file: "", credit: "", line: [a[0], a[1], b[0], b[1]] }],
  };
  const high = top + (steep.form === "gable" ? 0.7 : 1.1), stacks = Array.from({ length: model.stack }, (_, k): Stack => (steep.form === "gable" && steep.ridge === "across" ? [wide * 0.5 + 0.9, deep * 0.62, high] : [k ? wide - 0.6 : 0.6, deep * (0.42 + 0.16 * roll(seed, 33 + k)), high]));
  return { row, top, stacks };
};
/** An invented shop: the words on its board and its trade. */
export const shopOf = (seed: number): { name: string; sort: string } => {
  const trade = one(stock.names.trades, roll(seed, 41)), who = one(stock.names.of, roll(seed, 42)), what = one(trade.is, roll(seed, 43));
  return { name: roll(seed, 44) < 0.7 ? `${who}  ${what}` : what, sort: trade.sort };
};
/** The four walls of a house on its plot, eight numbers a piece as the city data has them. */
export const wallsOf = ({ a, b, deep }: Plot): [Spot, Spot][] => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -((b[1] - a[1]) / l) * deep, ny = ((b[0] - a[0]) / l) * deep, c: Spot = [b[0] + nx, b[1] + ny], d: Spot = [a[0] + nx, a[1] + ny]; return [[a, b], [b, c], [c, d], [d, a]]; };
