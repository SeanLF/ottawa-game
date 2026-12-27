import { z } from "zod";
import rows from "./life.json" with { type: "json" };

const n = z.number().positive(),
  name = z.enum(["canoe", "kayak", "rowing", "tour", "police-boat"]);
export type BoatKind = z.infer<typeof name>;
export const boatRow = z
  .record(
    name,
    z.strictObject({
      says: z.string(),
      long: n,
      wide: n,
      pace: n,
      push: n,
      turn: n,
      drag: n,
      floor: n,
      shot: z.enum(["boat", "launch", "cutter"]),
      /** How far ahead of its middle he sits. */ sits: z.number().optional(),
      /** With no more than so many metres of water across it goes slower. */ narrow: z
        .strictObject({ wide: n, pace: n })
        .optional(),
    }),
  )
  .parse(rows.helm.kinds);
export const boatRules = z
  .strictObject({ reach: n, shore: n, land: n, level: n, slice: n, stroke: n })
  .parse(rows.helm.rules);
export const navigable = (month: number, snow: number): boolean =>
  snow < 0.05 && month >= rows.boats.months[0] && month <= rows.boats.months[1];
export const isBoat = (model: string): model is BoatKind => Object.hasOwn(boatRow, model);

/** What `fits` and `paddle` have to know of a boat. The police boat brings its own. */
export type Craft = Pick<(typeof boatRow)[BoatKind], "long" | "wide" | "pace" | "push" | "turn" | "drag">;
const craftOf = (kind: BoatKind | Craft): Craft => (typeof kind === "string" ? boatRow[kind] : kind);

export interface Helm {
  x: number;
  y: number;
  z: number;
  face: number;
  v: number;
}
export type Water = (x: number, y: number) => number | null;
export const fits = ({ x, y, z, face }: Helm, kind: BoatKind | Craft, water: Water): boolean => {
  const { long, wide } = craftOf(kind),
    c = Math.cos(face),
    s = Math.sin(face);
  return [
    [0, 0],
    [0, wide / 2],
    [0, -wide / 2],
    [long / 2, 0],
    [-long / 2, 0],
    [long / 4, wide / 2],
    [-long / 4, -wide / 2],
    [long / 4, -wide / 2],
    [-long / 4, wide / 2],
  ].every(([ahead, side]) => {
    const h = water(x + c * ahead - s * side, y + s * ahead + c * side);
    return h !== null && Math.abs(h - z) <= boatRules.level;
  });
};

const CAST = 2.5;
/** So fast it may go here. A fast boat slows down where both banks are near, as on the canal. */
export const paceAt = (
  { x, y, face }: Pick<Helm, "x" | "y" | "face">,
  { pace, narrow }: Pick<(typeof boatRow)[BoatKind], "pace" | "narrow">,
  water: Water,
): number => {
  if (!narrow) return pace;
  let across = 0;
  for (const side of [1, -1])
    for (
      let k = 1;
      k * CAST <= narrow.wide &&
      water(x - Math.sin(face) * side * k * CAST, y + Math.cos(face) * side * k * CAST) !== null;
      k += 1
    )
      across += CAST;
  return across < narrow.wide ? narrow.pace : pace;
};
export const paddle = (was: Helm, kind: BoatKind | Craft, go: number, side: number, dt: number, water: Water): Helm => {
  const { pace, push, turn, drag } = craftOf(kind);
  const n = Math.max(1, Math.ceil(dt / boatRules.slice)),
    h = dt / n;
  let at = was;
  for (let k = 0; k < n; k += 1) {
    const v = Math.max(-pace / 3, Math.min(pace, (at.v + go * push * h) * Math.exp(-drag * h)));
    const face = at.face - side * turn * Math.min(1, Math.abs(v) + Math.abs(go)) * h;
    const x = at.x + Math.cos(face) * v * h,
      y = at.y + Math.sin(face) * v * h,
      z = water(x, y);
    const next = { x, y, z: z ?? at.z, face, v };
    if (z === null || Math.abs(z - at.z) > boatRules.level || !fits(next, kind, water)) return { ...at, v: 0 };
    at = next;
  }
  return at;
};
