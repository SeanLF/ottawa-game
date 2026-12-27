import rules from "./pitches.json" with { type: "json" };

export type Point = [x: number, y: number];
export type Sport = keyof typeof rules.bounds;
export interface Place {
  sport: Sport;
  at: Point;
  turn: number;
  size: [long: number, wide: number];
  half?: true;
  name?: string;
  posts?: "soccer" | "football" | "combo";
  rink?: true;
}
export interface Stroke {
  at: Point[];
  wide: number;
}
const box = (l: number, w: number): Point[] => [
  [-l, -w],
  [l, -w],
  [l, w],
  [-l, w],
  [-l, -w],
];
const both = (at: Point[]): Point[][] => [at, at.map(([x, y]) => [-x, y])];
const arc = (x: number, y: number, r: number, from = 0, to = 2 * Math.PI): Point[] => {
  const n = 2 * Math.max(5, Math.ceil((Math.abs(to - from) * r) / 1.6));
  return Array.from({ length: n + 1 }, (_, k) => {
    const a = from + ((to - from) * k) / n;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
};
const spot = (x: number, y: number): Point[] => [
  [x - 0.12, y],
  [x + 0.12, y],
];
export const isDiamond = (sport: Sport): boolean => sport === "baseball" || sport === "softball";
/** The painted field, long and wide, inside its place with the margin. */
export const fit = ({ sport, size, half }: Place): [number, number] => {
  const l = size[0] - 2 * rules.margin,
    w = size[1] - 2 * rules.margin;
  if (sport === "soccer") {
    const [most, broad] = rules.size.soccer,
      long = Math.min(most, l);
    return [long, Math.min(broad, w, long * 0.75)];
  }
  if (sport !== "basketball" && sport !== "football" && sport !== "volleyball") return [l, w];
  const [a, b] = rules.size[half ? "half" : sport],
    s = Math.min(1, l / a, w / b);
  return [a * s, b * s];
};
/** A diamond from its home corner: how far home lies along the middle, the length of the foul lines and between bases. */
export const diamond = ({ sport, size }: Place): { home: number; reach: number; base: number } => {
  const reach = Math.min(...size) - 2 * rules.margin;
  return {
    home: rules.margin * Math.SQRT2,
    reach,
    base: Math.min(rules.bases[sport === "baseball" ? "baseball" : "softball"], reach * 0.75),
  };
};
/** The ground a place takes in the city, so nothing grows on it. */
export const outline = (p: Place): Point[] => {
  const {
      at: [x, y],
      turn,
      size: [long, wide],
    } = p,
    c = Math.cos(turn),
    s = Math.sin(turn),
    { home, reach } = diamond(p);
  const own: Point[] = isDiamond(p.sport)
    ? [
        [0, 0],
        ...[-2, -1, 0, 1, 2].map(
          (k): Point => [home + Math.cos((k * Math.PI) / 8) * reach, Math.sin((k * Math.PI) / 8) * reach],
        ),
      ]
    : box(long / 2, wide / 2).slice(0, 4);
  return own.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
};
const court = (l: number, w: number, half: boolean): Point[][] => {
  const s = l / (half ? 14 : 28),
    end = l / 2,
    hoop = end - 1.575 * s,
    key = end - 5.8 * s,
    side = 6.6 * s,
    far = 6.75 * s,
    turn = Math.asin(side / far),
    meet = hoop - Math.cos(turn) * far;
  const one: Point[][] = [
    [
      [end, 2.45 * s],
      [key, 2.45 * s],
      [key, -2.45 * s],
      [end, -2.45 * s],
    ],
    half ? arc(key, 0, 1.8 * s) : arc(key, 0, 1.8 * s, Math.PI / 2, (3 * Math.PI) / 2),
    [
      [end, side],
      [meet, side],
    ],
    [
      [end, -side],
      [meet, -side],
    ],
    arc(hoop, 0, far, Math.PI - turn, Math.PI + turn),
  ];
  return [
    box(end, w / 2),
    ...(half
      ? [...one, arc(-end, 0, 1.8 * s, -Math.PI / 2, Math.PI / 2)]
      : [
          ...one,
          ...one.map((at): Point[] => at.map(([x, y]) => [-x, y])),
          [
            [0, -w / 2],
            [0, w / 2],
          ] as Point[],
          arc(0, 0, 1.8 * s),
        ]),
  ];
};
const soccer = (l: number, w: number, real: boolean): Point[][] => {
  const a = l / 2,
    b = w / 2,
    round = real ? 9.15 : Math.min(9.15, l * 0.09, w * 0.2),
    deep = real ? 16.5 : l * 0.13,
    broad = real ? 20.16 : w * 0.28;
  const area = (d: number, h: number) =>
      both([
        [a, h],
        [a - d, h],
        [a - d, -h],
        [a, -h],
      ]),
    dee = Math.acos(5.5 / 9.15);
  return [
    box(a, b),
    [
      [0, -b],
      [0, b],
    ],
    arc(0, 0, round),
    spot(0, 0),
    ...area(deep, broad),
    ...(real
      ? [
          ...area(5.5, 9.16),
          ...both(spot(a - 11, 0)),
          ...both(arc(a - 11, 0, 9.15, Math.PI - dee, Math.PI + dee)),
          ...[-1, 1].flatMap((y) => both(arc(a, y * b, 1, Math.atan2(-y, 0), Math.atan2(-y, 0) - (y * Math.PI) / 2))),
        ]
      : []),
  ];
};
const gridiron = (l: number, w: number): Point[][] => [
  box(l / 2, w / 2),
  ...Array.from({ length: 10 }, (_, k): Point[] => [
    [(l * (k + 1)) / 11 - l / 2, -w / 2],
    [(l * (k + 1)) / 11 - l / 2, w / 2],
  ]),
];
const bases = (p: Place): Stroke[] => {
  const { home, reach, base } = diamond(p),
    c = Math.SQRT1_2,
    at = (a: number, b: number): Point => [home + (a + b) * c, (a - b) * c],
    wide = rules.line.diamond;
  return [
    ...[at(reach, 0), at(0, reach)].map((end): Stroke => ({ at: [at(0, 0), end], wide })),
    ...[
      [base, 0],
      [base, base],
      [0, base],
      [0, 0],
    ].map(([a, b]): Stroke => ({ at: [at(a - 0.2, b), at(a + 0.2, b)], wide: 0.4 })),
  ];
};
/** The painted lines, in metres from the middle, the first number along the place; on a diamond from the home corner. */
export const marks = (p: Place): Stroke[] => {
  if (p.sport === "skate") return [];
  if (p.sport === "baseball" || p.sport === "softball") return bases(p);
  const [l, w] = fit(p),
    wide = rules.line[p.sport];
  const sheet =
    p.sport === "basketball"
      ? court(l, w, p.half ?? false)
      : p.sport === "soccer"
        ? soccer(l, w, p.size[0] >= rules.full)
        : p.sport === "football"
          ? gridiron(l, w)
          : [box(l / 2, w / 2)];
  return sheet.map((at) => ({ at, wide }));
};
