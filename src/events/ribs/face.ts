/** The front of a rib stand in metres: `wide` from end to end, the banners from `foot` up to `top`, of which the last `wing` on either side is turned to the street. Below hangs the cloth of the counter. The drawn sheet holds one such front for every crew, `across` in a row. */
export const FACE = {
  wide: 12,
  foot: 2.75,
  tall: 5.25,
  wing: 0.85,
  cloth: { wide: 3.3, tall: 1 },
  dots: 170,
  across: 2,
} as const;
export type Box = readonly [x: number, y: number, wide: number, tall: number];
const CELL = { wide: 2048, tall: 1068 };
/** How large the sheet is for so many crews, in dots. */
export const sheetOf = (many: number): { wide: number; tall: number } => ({
  wide: CELL.wide * FACE.across,
  tall: CELL.tall * Math.ceil(many / FACE.across),
});
/** Where the front of a crew begins on the sheet, in dots from its upper left corner. */
export const cornerOf = (crew: number): [number, number] => [
  (crew % FACE.across) * CELL.wide,
  Math.floor(crew / FACE.across) * CELL.tall,
];
/** The cloth of the counter lies under the banners. */
export const CLOTH: Box = [0, FACE.tall + 0.01, FACE.cloth.wide, FACE.cloth.tall];
const GAP = 0.07,
  LEFT = 0.95,
  SIDE = 2.6,
  MID = FACE.wide - 2 * (LEFT + SIDE + GAP);
/** Heights shared out so that a column is full, with a gap between the rows. */
const rows = (from: number, to: number, shares: readonly number[]): [number, number][] => {
  const all = shares.reduce((a, b) => a + b, 0),
    room = to - from - GAP * (shares.length - 1);
  let y = from;
  return shares.map((s) => {
    const tall = (room * s) / all,
      at: [number, number] = [y, tall];
    y += tall + GAP;
    return at;
  });
};
type Sort = "side" | "strip" | "name" | "beast" | "price" | "wide" | "tall" | "joke";
export interface Cloth {
  sort: Sort;
  at: Box /** Counts the cloths of one sort on this front. */;
  nth: number;
}
const COLUMNS: Record<string, readonly (readonly Sort[])[]> = {
  beside: [
    ["wide", "tall", "joke", "wide", "tall", "wide"],
    ["tall", "wide", "wide", "joke", "tall", "wide"],
  ],
  over: [
    ["tall", "wide", "joke", "tall", "wide", "wide"],
    ["wide", "wide", "tall", "joke", "wide", "tall"],
  ],
  tall: [
    ["wide", "joke", "tall", "wide", "wide", "tall"],
    ["wide", "tall", "wide", "tall", "joke", "wide"],
  ],
};
const SHARE: Partial<Record<Sort, number>> = { wide: 0.6, tall: 1.25, joke: 0.66 };
export type Plan = "beside" | "over" | "tall";
/** All cloths of a front, from the upper left corner, in metres. */
export const cloths = (plan: Plan): Cloth[] => {
  const all: Omit<Cloth, "nth">[] = [
    { sort: "side", at: [0, 0.75, FACE.wing - 0.05, 4.5] },
    { sort: "side", at: [FACE.wide - FACE.wing + 0.05, 0.75, FACE.wing - 0.05, 4.5] },
  ];
  const x = LEFT + SIDE + GAP,
    half = (MID - GAP) / 2,
    add = (sort: Sort, ...at: number[]): void => {
      all.push({ sort, at: at as unknown as Box });
    };
  COLUMNS[plan].forEach((list, side) =>
    rows(
      0.4,
      FACE.tall,
      list.map((s) => SHARE[s] ?? 1),
    ).forEach(([y, tall], k) => {
      const at = side ? x + MID + GAP : LEFT,
        n = (SIDE - GAP) / 2;
      if (list[k] === "tall") {
        add("tall", at, y, n, tall);
        add("tall", at + n + GAP, y, n, tall);
      } else add(list[k], at, y, SIDE, tall);
    }),
  );
  const thirds = (sort: Sort, from: number, wide: number, y: number, tall: number, many: number): void => {
    const one = (wide - GAP * (many - 1)) / many;
    for (let k = 0; k < many; k += 1) add(sort, from + k * (one + GAP), y, one, tall);
  };
  if (plan === "beside") {
    const [[a, s], [b, big], [c, t], [d, low]] = rows(0, FACE.tall, [0.5, 2.5, 0.5, 1.6]);
    add("strip", x, a, MID, s);
    add("name", x, b, half, big);
    add("beast", x + half + GAP, b, half, big);
    add("strip", x, c, MID, t);
    thirds("tall", x, half, d, low, 2);
    thirds("price", x + half + GAP, half, d, low, 3);
  } else if (plan === "over") {
    const [[a, s], [b, big], [c, low], [d, t]] = rows(0, FACE.tall, [0.5, 1.7, 2.45, 0.5]),
      third = 1.32;
    add("strip", x, a, MID, s);
    add("name", x, b, MID, big);
    add("beast", x + third + GAP, c, MID - 2 * (third + GAP), low);
    add("strip", x, d, MID, t);
    const [[p, up], [q, down]] = rows(c, c + low, [1, 1]);
    add("price", x, p, third, up);
    add("price", x, q, third, down);
    add("price", x + MID - third, p, third, up);
    add("tall", x + MID - third, q, third, down);
  } else {
    const wide = 2.15,
      [[a, big], [b, t]] = rows(0, FACE.tall, [2.6, 2.15]),
      rest = MID - wide - GAP,
      [[c, s], [d, name], [e, u]] = rows(a, a + big, [0.5, 1.6, 0.5]);
    add("beast", x, a, wide, big);
    add("strip", x + wide + GAP, c, rest, s);
    add("name", x + wide + GAP, d, rest, name);
    add("strip", x + wide + GAP, e, rest, u);
    thirds("price", x, MID * 0.62, b, t, 3);
    thirds("tall", x + MID * 0.62 + GAP, MID * 0.38 - GAP, b, t, 2);
  }
  const seen = new Map<Sort, number>();
  return all.map((c) => {
    const nth = seen.get(c.sort) ?? 0;
    seen.set(c.sort, nth + 1);
    return { ...c, nth };
  });
};
