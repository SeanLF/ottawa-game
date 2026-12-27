import type { Point } from "./plan.ts";
import table from "./stalls.json" with { type: "json" };

/** One sort of shop in a covered market. */
interface Goods {
  thing?: string;
  piece?: string;
  size: readonly number[];
  counter: number;
  keeper: number;
  kind: string /** How far before its middle and how high its name is, and how wide. */;
  sign?: readonly number[];
}
const GOODS: Record<string, Goods> = table.goods,
  DEEP = 0.7,
  /** The board over a shop. */ BOARD = [1.512, 2.98, 1.76],
  /** So much is left between the counters of two neighbours, or they count as one long counter. */ APART = 0.6;
export const SORTS = Object.keys(GOODS) as [string, ...string[]];
/** A shop as the data of a hall gives it. */
export interface Stall {
  goods: string;
  level: number;
  at: Point;
  turn: number;
  en: string;
  fr: string;
  also: string[] /** During which use of the house it is there. */;
  use?: string;
}
interface Stock {
  stalls: Stall[];
  things: {
    kind: string;
    level: number;
    at: Point;
    turn: number;
    step: Point;
    count: number;
    up: number;
    size: number[];
    use?: string;
  }[];
  plants: {
    level: number;
    piece: string;
    at: Point;
    size: number;
    r: number;
    turn?: number;
    in?: string[];
    use?: string;
  }[];
  people: { level: number; at: Point; turn: number; act: string; up: number; use?: string }[];
}
/** A place so many metres before the middle of a stall. */
export const before = ({ at: [x, y], turn }: Pick<Stall, "at" | "turn">, far: number): Point => {
  const a = (turn * Math.PI) / 180;
  return [x + Math.cos(a) * far, y + Math.sin(a) * far];
};
/** Every stall as what it is made of: the thing or the model that stands there, and whoever sells at it. The models of the outdoor market look the other way. */
export const stocked = <H extends Stock>(h: H): H => ({
  ...h,
  things: [
    ...h.things,
    ...h.stalls.map(({ goods, level, at, turn, use }) => {
      const { thing, size } = GOODS[goods];
      return {
        kind: thing ?? "space",
        level,
        at,
        turn,
        step: [0, 0] as [number, number],
        count: 1,
        up: 0,
        size: [...size],
        use,
      };
    }),
  ],
  plants: [
    ...h.plants,
    ...h.stalls.flatMap(({ goods, level, at, turn, use }) => {
      const { piece } = GOODS[goods];
      return piece ? [{ level, piece, at, size: 1, r: DEEP, turn: turn + 180, in: undefined, use }] : [];
    }),
  ],
  people: [
    ...h.people,
    ...h.stalls.map((s) => ({
      level: s.level,
      at: before(s, GOODS[s.goods].keeper),
      turn: s.turn,
      act: "stand" as const,
      up: 0,
      use: s.use,
    })),
  ],
});
/** A scan of a real skeleton, and the models that some of the stalls are, as the list of the shop's models gives them. */
export const MODELS: readonly { id: string; file: string }[] = [
  { id: "triceratops", file: "/models/bones/triceratops-1.glb" },
  ...Object.values(GOODS).flatMap(({ piece }) =>
    piece ? [{ id: piece, file: `/models/kit/placed-${piece}-near.glb` }] : [],
  ),
];
/** The counter of a stall as the till that a customer stands at, in the frame of the house, and which trade it is. */
export const tillOf = (s: Stall): { id: "till"; x: number; y: number; w: number; d: number; kind: string } => {
  const { size, counter, kind } = GOODS[s.goods],
    [x, y] = before(s, counter);
  return { id: "till", x, y, w: size[0] - APART, d: DEEP, kind };
};
/** Where a customer stands at its counter, in the frame of the house: clear of the front of the stall, which is further from the till at some than at others. */
export const customerAt = (s: Stall): Point => before(s, GOODS[s.goods].size[1] / 2 + 0.5);
/** The board over a shop on which its name is: its middle before the middle of the shop, and its height. */
export const nameOf = (s: Stall): { at: Point; up: number; wide: number } | null => {
  const { thing, sign: [ahead, up, wide] = BOARD } = GOODS[s.goods];
  return thing ? { at: before(s, ahead), up, wide } : null;
};
