import type { BufferGeometry } from "three";
import { nordics } from "./nordic.ts";
import { street } from "./nordic-street.ts";
import { z } from "zod";
import { itemKind, type Kind, kindReaches, piece } from "../design/item-kind.ts";
import { beams } from "./beams.ts";
import { downtown } from "./downtown.ts";
import { five } from "./five.ts";
import { huts } from "./huts.ts";
import { BACK_PARTS } from "./service-parts.ts";
import { people } from "./people.ts";
import { letters } from "./letters.ts";
import { lineAt, sculptures } from "./sculptures.ts";
import { statues } from "./statues.ts";
import { streetMetal } from "./street-metal.ts";
import { flagMakers } from "../draw/blocks/flag.ts";
import { signMakers } from "./signs/index.ts";
import { light_mast } from "./flood.ts";
import type { Row, Shape, Stock } from "./stock.ts";
import raw from "./works.json" with { type: "json" };

const n = z.number(),
  away = n.positive(),
  says = z.string().min(1).max(40);
const work = itemKind
  .pick({ name: true, city: true, see: true, near: true, solid: true })
  .extend({
    at: z.tuple([n, n]),
    face: n,
    city: itemKind.shape.city.default(0),
    parts: z.array(piece),
    apart: z.boolean().default(false),
    solid: itemKind.shape.solid.default([]),
    clears: itemKind.shape.solid.default([]),
    walls: z.tuple([away, away]).optional(),
    credit: z.strictObject({ at: z.tuple([n, n]), lines: z.array(says).min(1).max(3) }).optional(),
    names: z.array(z.strictObject({ part: piece, says })).default([]),
    back: z.array(z.enum(BACK_PARTS)).default([]),
    instead: itemKind.shape.solid.default([]),
    from: z.string().min(1),
  })
  .refine(kindReaches, { path: ["near"], message: "near exceeds see" });
export const works = z.array(work).parse(raw);
type Work = (typeof works)[number];
const CELL = 128,
  GENERIC: ReadonlySet<string> = new Set(["statue", "bust"]),
  MADE_UP = "art",
  POST = 0.4,
  READS = 16;
const cellOf = (x: number, y: number): string => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
const beside = ({ at: [x, y], face }: Pick<Work, "at" | "face">, out: number, side: number): [number, number] => [
  x + Math.cos(face) * out - Math.sin(face) * side,
  y + Math.sin(face) * out + Math.cos(face) * side,
];
const spaced = (from: number, to: number): number[] => {
  const many = Math.max(1, Math.ceil((to - from) / (POST * 1.8)));
  return Array.from({ length: many + 1 }, (_, k) => from + ((to - from) * k) / many);
};
const round = ([wide, deep]: readonly [number, number]): Kind["solid"] => {
  const half = wide / 2 - POST,
    back = Math.min(-POST, POST - deep);
  return [
    ...spaced(-half, half).flatMap((side): Kind["solid"] => [
      [-POST, side, POST],
      [back, side, POST],
    ]),
    ...spaced(back, -POST).flatMap((out): Kind["solid"] => [
      [out, -half, POST],
      [out, half, POST],
    ]),
  ];
};
const inWalls = (x: number, y: number): boolean =>
  works.some(({ at, face, walls }) => {
    if (!walls) return false;
    const dx = x - at[0],
      dy = y - at[1],
      out = dx * Math.cos(face) + dy * Math.sin(face),
      side = dy * Math.cos(face) - dx * Math.sin(face);
    return Math.abs(side) < walls[0] / 2 && out < 0 && out > -walls[1];
  });
export const onWork = (x: number, y: number): boolean =>
  works.some(({ clears }) => clears.some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) < r)) || inWalls(x, y);
const spread = ({ parts }: Pick<Work, "parts">) =>
  parts.map(([name, out = 0, side = 0, ...rest]) => ({
    part: [name, 0, 0, ...rest] satisfies Work["parts"][number],
    out,
    side,
  }));
export const madeOf = (w: Work): { kind: Kind; at: [number, number]; words: string[] }[] => {
  const kind = (parts: Work["parts"], solid: Kind["solid"], see: number, near: number): Kind => ({
      name: MADE_UP,
      sort: parts.some(([name]) => name in huts) ? "Shop stalls" : "Museum and memorial",
      city: w.city,
      see,
      near,
      looks: [{ parts }],
      solid,
    }),
    firm: Kind["solid"] = [...w.solid, ...(w.walls ? round(w.walls) : [])],
    whole = w.parts.length ? [{ kind: kind(w.parts, firm, w.see, w.near), at: w.at, words: [] }] : [],
    own = [
      ...(w.apart
        ? spread(w).map(({ part, out, side }, k) => ({
            kind: kind([part], k ? [] : firm.map(([o, s, r]) => [o - out, s - side, r]), w.see, w.near),
            at: beside(w, out, side),
            words: [],
          }))
        : whole),
      ...w.names.map(({ part, says: word }) => ({ kind: kind([part], [], w.see, w.near), at: w.at, words: [word] })),
    ];
  if (!w.credit) return own;
  const {
      at: [out, side],
      lines,
    } = w.credit,
    at = beside(w, out, side);
  return [
    ...own,
    { kind: kind([["credit_board"]], [[0, 0, 0.12]], 90, READS), at, words: [] },
    ...lines.map((line, k) => ({ kind: kind([["credit_line", ...lineAt(k)]], [], 90, READS), at, words: [line] })),
  ];
};
export const withWorks = <T extends Pick<Stock, "kinds" | "rows">>(data: T): T => {
  const had = data.kinds ?? [],
    taken = works.flatMap((w) => w.instead),
    kept = ([kind, x, y]: Row): boolean =>
      had[kind].name !== MADE_UP &&
      !inWalls(x, y) &&
      (!GENERIC.has(had[kind].name) || !taken.some(([tx, ty, r]) => Math.hypot(x - tx, y - ty) < r)),
    rows: Record<string, Row[]> = Object.fromEntries(
      Object.entries(data.rows ?? {}).map(([key, list]) => [key, list.filter(kept)]),
    ),
    more = works.flatMap((w) => madeOf(w).map((m) => ({ ...m, face: w.face })));
  more.forEach(({ at: [x, y], face, words }, k) => {
    (rows[cellOf(x, y)] ??= []).push([
      had.length + k,
      x,
      y,
      face,
      0,
      ...(words.length ? ([null, 1, ...words] as const) : []),
    ]);
  });
  return { ...data, rows, kinds: [...had, ...more.map(({ kind }) => kind)] };
};
const backs = new Map(
  works.flatMap((w) => w.parts.flatMap(([shape]) => (shape in huts ? [[shape, w.back] as const] : []))),
);
const MAKERS: Record<string, (fine: boolean) => BufferGeometry> = {
  ...letters,
  ...sculptures,
  ...beams,
  ...downtown,
  ...people,
  ...five,
  ...nordics,
  ...street,
  ...statues,
  ...streetMetal,
  ...flagMakers,
  ...signMakers,
  light_mast,
  hut_red: () => huts.hut_red(backs.get("hut_red")),
  hut_blue: () => huts.hut_blue(backs.get("hut_blue")),
  hut_name: huts.hut_name,
  stone_front: huts.stone_front,
};
export const forms = (): Map<string, Shape> =>
  new Map(Object.entries(MAKERS).map(([name, make]) => [name, { near: make(true), far: make(false) }]));
