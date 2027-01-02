import type { Point } from "./plan.ts";
import table from "./stalls.json" with { type: "json" };

interface Goods {
  thing?: string;
  piece?: string;
  size: readonly number[];
  counter: number;
  keeper: number;
  kind: string;
  sign?: readonly number[];
}
const GOODS: Record<string, Goods> = table.goods,
  DEEP = 0.7,
  BOARD = [1.512, 2.98, 1.76],
  APART = 0.6;
export const SORTS = Object.keys(GOODS) as [string, ...string[]];
export interface Stall {
  goods: string;
  level: number;
  at: Point;
  turn: number;
  en: string;
  fr: string;
  also: string[];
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
export const before = ({ at: [x, y], turn }: Pick<Stall, "at" | "turn">, far: number): Point => {
  const a = (turn * Math.PI) / 180;
  return [x + Math.cos(a) * far, y + Math.sin(a) * far];
};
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
export const MODELS: readonly { id: string; file: string }[] = [
  { id: "triceratops", file: "/models/bones/triceratops-1.glb" },
  ...Object.values(GOODS).flatMap(({ piece }) =>
    piece ? [{ id: piece, file: `/models/kit/placed-${piece}-near.glb` }] : [],
  ),
];
export const tillOf = (s: Stall): { id: "till"; x: number; y: number; w: number; d: number; kind: string } => {
  const { size, counter, kind } = GOODS[s.goods],
    [x, y] = before(s, counter);
  return { id: "till", x, y, w: size[0] - APART, d: DEEP, kind };
};
export const customerAt = (s: Stall): Point => before(s, GOODS[s.goods].size[1] / 2 + 0.5);
export const nameOf = (s: Stall): { at: Point; up: number; wide: number } | null => {
  const { thing, sign: [ahead, up, wide] = BOARD } = GOODS[s.goods];
  return thing ? { at: before(s, ahead), up, wide } : null;
};
