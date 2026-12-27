import rules from "./courts.json" with { type: "json" };

export type Point = [x: number, y: number];
export interface Stroke {
  at: Point[];
  wide: number;
  second?: boolean;
}
export type Sport = keyof typeof rules.sports;
const box = (l: number, w: number): Point[] => [
  [-l, -w],
  [l, -w],
  [l, w],
  [-l, w],
  [-l, -w],
];
const both = (at: Point[]): Point[][] => [at, at.map(([x, y]) => [-x, y])];
const SINGLES = 4.115,
  SERVE = 6.4,
  TICK = 0.1,
  KITCHEN = 2.13;
const sheets: Record<Sport, (l: number, w: number) => Point[][]> = {
  tennis: (l, w) => [
    box(l, w),
    ...[-SINGLES, SINGLES].map((v): Point[] => [
      [-l, v],
      [l, v],
    ]),
    ...both([
      [SERVE, -SINGLES],
      [SERVE, SINGLES],
    ]),
    [
      [-SERVE, 0],
      [SERVE, 0],
    ],
    ...both([
      [l, 0],
      [l - TICK, 0],
    ]),
  ],
  pickleball: (l, w) => [
    box(l, w),
    ...both([
      [KITCHEN, -w],
      [KITCHEN, w],
    ]),
    ...both([
      [KITCHEN, 0],
      [l, 0],
    ]),
  ],
};
/** The painted lines of a court, in metres from its middle, the first number along it. */
export const marks = (sport: Sport, also?: string): Stroke[] => {
  const [l, w] = rules.sports[sport].size,
    own = sheets[sport](l / 2, w / 2).map((at): Stroke => ({ at, wide: rules.line }));
  return also === "pickleball" && sport !== "pickleball"
    ? [...own, ...marks("pickleball").map((s) => ({ ...s, second: true }))]
    : own;
};
