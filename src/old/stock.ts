import { chance } from "../core/chance.ts";
import type { Spot } from "../houses/outline.ts";
import { shifted } from "../houses/learn.ts";
import { type Row, rows, type Unit } from "../houses/shape.ts";
import lasting from "./lasting.json" with { type: "json" };
import stock from "./stock.json" with { type: "json" };
import { boards } from "./trades.ts";

export type Use = "shop" | "home" | "hall" | "church" | "tower" | "barn" | "back";
export interface Plot {
  a: Spot;
  b: Spot;
  deep: number;
  use: Use;
  seed: number;
  like: number;
}
export type Stack = readonly [along: number, behind: number, top: number];
const proven = new Set(Object.keys(lasting.stood).map(Number));
export const stood = (own: number): boolean => proven.has(own);
export const missing = ({ own, file }: { own: readonly number[]; file: string }): boolean =>
  own.length ? !own.some(stood) : !stock.stands.some((s) => file.endsWith(s));
export const on = ({ a, b, deep }: Plot, x: number, y: number, less = 0): boolean => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    ux = (b[0] - a[0]) / l,
    uy = (b[1] - a[1]) / l,
    u = (x - a[0]) * ux + (y - a[1]) * uy,
    v = (y - a[1]) * ux - (x - a[0]) * uy;
  return u > less && u < l - less && v > less && v < deep - less;
};

interface Model {
  many: number;
  stack: number;
  floors: number[];
  each: number;
  tones: string[];
  row: Row;
}
const modelled = (use: Use): Model[] =>
    stock.kinds[use].map(({ many, stack, floors, each, tones, face, roof }) => ({
      many,
      stack,
      floors,
      each,
      tones,
      row: rows.parse([
        {
          own: 0,
          sure: 1,
          faces: [{ on: 0, ...face }],
          roof,
          pictures: [{ on: 0, file: "", credit: "", line: [0, 0, 1, 0] }],
        },
      ])[0],
    })),
  models: Record<Use, Model[]> = {
    shop: modelled("shop"),
    home: modelled("home"),
    hall: modelled("hall"),
    church: modelled("church"),
    tower: modelled("tower"),
    barn: modelled("barn"),
    back: modelled("back"),
  };
const one = <T>(list: readonly T[], dice: number): T => list[Math.min(list.length - 1, Math.floor(dice * list.length))];
const byMany = <T extends { many: number }>(list: readonly T[], dice: number): T => {
  let left = dice * list.reduce((s, m) => s + m.many, 0);
  return list.find((m) => (left -= m.many) < 0) ?? list[0];
};
const fronts = (wide: number, tone: string, dice: number): Unit[] => {
  const shop = (door: Unit["door"]): Unit => ({ kind: "shop", wide: 2.6, n: 1, tone, door }),
    up: Unit = { kind: "door", wide: 1, n: 1, tone, door: "none" };
  return wide > 11
    ? [shop("middle"), up, shop("middle")]
    : wide > 7
      ? dice < 0.5
        ? [shop("middle"), up]
        : [up, shop("middle")]
      : [shop(wide > 5 ? "middle" : dice < 0.5 ? "left" : "right")];
};
export const houseOf = ({ a, b, deep, use, seed, like }: Plot): { row: Row; top: number; stacks: Stack[] } => {
  const wide = Math.hypot(b[0] - a[0], b[1] - a[1]),
    model = byMany(models[use], like),
    [face] = model.row.faces,
    tone = shifted(one(model.tones, chance(seed, 22)), 0.92 + 0.16 * chance(seed, 23), 0.06 * (chance(seed, 24) - 0.5)),
    [least, most] = model.floors,
    storeys = least + Math.round(chance(seed, 25) * (most - least));
  const board = one(stock.boards, chance(seed, 26)),
    paint = one(stock.boards.slice(0, 3).concat("#5a3a22", "#6f6a58"), chance(seed, 27)),
    steep = model.row.roof,
    tall =
      steep.form === "flat"
        ? 0
        : use === "tower"
          ? steep.tall
          : Math.min(steep.tall, (steep.form === "gable" && steep.ridge === "across" ? wide : deep) * 0.55),
    first = face.ground.tall + 0.25 * (chance(seed, 28) - 0.5),
    top = first + storeys * model.each + face.top + (face.cornice?.tall ?? 0) * 0.6 + tall + 0.35 * chance(seed, 29);
  const front = {
    ...face,
    aged: true,
    wall: { ...face.wall, tone },
    ground: {
      ...face.ground,
      tall: first,
      ...(use === "shop"
        ? { units: fronts(wide, paint, chance(seed, 30)), sign: board }
        : { units: chance(seed, 31) < 0.5 ? face.ground.units : [...face.ground.units].reverse() }),
    },
    floors: storeys ? [{ ...face.floors[0], n: storeys }] : [],
    porch: wide > 5 && wide < 12 ? face.porch : undefined,
    bays: wide > 6 && storeys ? face.bays : undefined,
  };
  const row: Row = {
    ...model.row,
    faces: [front],
    roof: { ...steep, tall, tone: shifted(steep.tone, 0.85 + 0.3 * chance(seed, 32), 0) },
    pictures: [{ on: 0, file: "", credit: "", line: [a[0], a[1], b[0], b[1]] }],
  };
  const high = top + (steep.form === "gable" ? 0.7 : 1.1),
    stacks = Array.from(
      { length: model.stack },
      (_, k): Stack =>
        steep.form === "gable" && steep.ridge === "across"
          ? [wide * 0.5 + 0.9, deep * 0.62, high]
          : [k ? wide - 0.6 : 0.6, deep * (0.42 + 0.16 * chance(seed, 33 + k)), high],
    );
  return { row, top, stacks };
};
export const shopOf = (seed: number): { name: string; sort: string } => {
  const who = one(stock.names.of, chance(seed, 42)),
    { what, sort } = one(boards, chance(seed, 41));
  return { name: chance(seed, 44) < 0.7 ? `${who}  ${what}` : what, sort };
};
export const wallsOf = ({ a, b, deep }: Plot): [Spot, Spot][] => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    nx = -((b[1] - a[1]) / l) * deep,
    ny = ((b[0] - a[0]) / l) * deep,
    c: Spot = [b[0] + nx, b[1] + ny],
    d: Spot = [a[0] + nx, a[1] + ny];
  return [
    [a, b],
    [b, c],
    [c, d],
    [d, a],
  ];
};
