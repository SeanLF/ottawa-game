export type Spot = [kind: string, x: number, y: number, reach: number];
export type Sort = "game" | "whole" | "half" | "scribble" | "stick" | "snow" | "trace" | "glow" | "paint";
export interface Drawing {
  id: string;
  sort: Sort;
  metres: [wide: number, high: number];
  at: [u: number, v: number, wide: number, high: number];
}
export interface Mark {
  x: number;
  y: number;
  turn: number;
  which: number;
  size: number;
  fresh: number;
  ink: number;
}
export interface Paving {
  stone: (x: number, y: number) => number;
  free: (x: number, y: number, room: number) => boolean;
}
export interface Group {
  x: number;
  y: number;
  rank: number;
  marks: Mark[];
}
interface Site {
  x: number;
  y: number;
  along: number;
  game: boolean;
}
export const RIM = 0.3,
  NEAR = 25,
  APART = 32;
const GRID = 1.5,
  ROOM = 0.9,
  HOMES = 0.3,
  FEWEST = 3,
  MOST = 7,
  WINDOW = 5,
  GAP = 0.1,
  SECOND = 5;
const BAND = 4.4,
  SHY = 0.5;
/** In winter the same children draw with their mittens in the snow beside the path: other drawings, no chalk, no hopscotch. */
export const inSnow = (drawings: readonly Drawing[]): Drawing[] =>
  drawings.map((d) => ({ ...d, sort: d.sort === "snow" ? "whole" : d.sort === "trace" ? "scribble" : "glow" }));
export const beside =
  (stone: Paving["stone"]): Paving["stone"] =>
  (x, y) => {
    const s = stone(x, y);
    return Math.min(-SHY - s, s + BAND);
  };
const toss = (a: number, b: number, salt: number): number => {
  let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(salt, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const dice = (a: number, b: number, salt: number): (() => number) => {
  let n = salt * 100003;
  return () => toss(a, b, (n += 1));
};
const sides = ({ x, y, turn, size, which }: Mark, drawings: readonly Drawing[]) => {
  const [w, h] = drawings[which].metres;
  return { x, y, c: Math.cos(turn), s: Math.sin(turn), w: (w * size) / 2, h: (h * size) / 2 };
};
type Box = ReturnType<typeof sides>;
/** Two turned rectangles are apart when one of their four sides separates them. */
export const apart = (a: Box, b: Box, gap: number): boolean =>
  [a, b].some(({ c, s }) =>
    [
      [c, s],
      [-s, c],
    ].some(([p, q]) => {
      const reach = (r: Box) => r.w * Math.abs(r.c * p + r.s * q) + r.h * Math.abs(r.c * q - r.s * p);
      return Math.abs((b.x - a.x) * p + (b.y - a.y) * q) > reach(a) + reach(b) + gap;
    }),
  );
export const boxOf = sides;
const fits = (stone: Paving["stone"], { x, y, c, s, w, h }: Box): boolean =>
  stone(x, y) > RIM &&
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
    [0, 0.5],
    [0, -0.5],
  ].every(([p, q]) => stone(x + c * p * w - s * q * h, y + s * p * w + c * q * h) > RIM);
/** Which way the path runs here: the direction in which you stay on it longest. */
export const wayOf = (stone: Paving["stone"], x: number, y: number): number => {
  let best = 0,
    most = -1;
  for (let k = 0; k < 12; k += 1) {
    const a = (k * Math.PI) / 12,
      c = Math.cos(a),
      s = Math.sin(a);
    let run = 0;
    for (const side of [1, -1])
      for (let d = 0.6; d <= 6 && stone(x + c * d * side, y + s * d * side) > RIM; d += 0.6) run += 1;
    if (run > most) {
      most = run;
      best = a;
    }
  }
  return best;
};
/** One group of children at work: a few drawings of different sizes, one not finished, scribbles where a stick was tried, and the chalk beside it. */
const gathering = (
  { x, y, along, game }: Site,
  drawings: readonly Drawing[],
  choice: (sort: Sort, more: () => number) => number,
  { stone, free }: Paving,
  roll: () => number,
): Mark[] => {
  const out: Mark[] = [],
    laid: Box[] = [],
    many = FEWEST + Math.floor(roll() * (MOST - FEWEST + 1)),
    sorts: Sort[] = [
      ...(game ? ["game" as const] : []),
      ...Array.from({ length: many - (game ? 2 : 1) }, () => "whole" as const),
      "half",
      "scribble",
      "scribble",
      "stick",
      ...(roll() < 0.6 ? ["scribble" as const] : []),
      ...(roll() < 0.5 ? ["stick" as const] : []),
    ];
  let drawn = 0,
    open = { x, y },
    near = false;
  for (const sort of sorts) {
    const which = choice(sort, roll);
    if (which < 0) continue;
    const size = sort === "game" ? 1 : sort === "stick" ? 0.9 + 0.2 * roll() : 0.6 + 0.6 * roll(),
      by = sort === "stick" && near,
      pale = roll() < 0.7 ? 1 : 2;
    for (let k = 0; k < 70; k += 1) {
      const d = (roll() - 0.5) * (by ? 2.4 : 3 + k * 0.1),
        e = (roll() - 0.5) * (by ? 2.4 : 3.6),
        turn =
          along +
          (sort === "game"
            ? -Math.PI / 2 + (roll() - 0.5) * 0.1
            : Math.floor(roll() * 4) * (Math.PI / 2) + (roll() - 0.5) * 0.8),
        mark = {
          x: (by ? open.x : x) + Math.cos(along) * d - Math.sin(along) * e,
          y: (by ? open.y : y) + Math.sin(along) * d + Math.cos(along) * e,
          turn,
          which,
          size,
          fresh: 0.75 + 0.25 * roll(),
          ink: pale,
        },
        box = sides(mark, drawings);
      if (
        !fits(stone, box) ||
        !laid.every((b) => apart(b, box, sort === "stick" ? 0.02 : GAP)) ||
        !free(mark.x, mark.y, Math.hypot(box.w, box.h))
      )
        continue;
      out.push(mark);
      laid.push(box);
      if (sort !== "scribble" && sort !== "stick") drawn += 1;
      if (sort === "half") {
        open = { x: mark.x, y: mark.y };
        near = true;
      }
      break;
    }
  }
  return drawn < FEWEST ? [] : out;
};
/** Blocks do not know each other: of two groups too near to each other the one with the higher rank stays, whichever came first. */
export const spaced = <G extends Group>(groups: readonly G[]): G[] =>
  groups.filter(
    (g) =>
      !groups.some(
        (o) =>
          o !== g &&
          Math.hypot(o.x - g.x, o.y - g.y) < APART &&
          (o.rank > g.rank || (o.rank === g.rank && o.x + o.y > g.x + g.y)),
      ),
  );
/** All the chalk of one block. Children draw where they are: beside each playground, school and market on the nearest paving, at most NEAR metres off, and now and then in front of a house. Between two groups there is nothing. */
export const groupsIn = (
  i: number,
  j: number,
  wide: number,
  drawings: readonly Drawing[],
  spots: readonly Spot[],
  paving: Paving,
  round = 0,
): Group[] => {
  const { stone } = paving,
    roll = dice(i, j, 1 + round),
    paved: [number, number, number][] = [],
    held: Group[] = [],
    used = new Set<number>(),
    first = ((((i + 2 * j) % 4) + 4) % 4) * WINDOW,
    wholes = drawings.flatMap((d, k) => (d.sort === "whole" ? [k] : []));
  for (let a = GRID / 2; a < wide; a += GRID)
    for (let b = GRID / 2; b < wide; b += GRID)
      if (stone(i * wide + a, j * wide + b) > ROOM) paved.push([i * wide + a, j * wide + b, roll()]);
  const own = new Set(Array.from({ length: WINDOW }, (_, k) => wholes[(first + k + round * 3) % wholes.length]));
  const choice = (sort: Sort, more: () => number): number => {
    const left = drawings.flatMap((d, k) =>
        d.sort === sort && !used.has(k) && !(sort === "half" && [...used].some((u) => d.id.endsWith(drawings[u].id)))
          ? [k]
          : [],
      ),
      mine = sort === "whole" ? left.filter((k) => own.has(k)) : left,
      from = mine.length ? mine : left,
      which = from[Math.floor(more() * from.length)] ?? -1;
    if (which >= 0 && sort !== "game") used.add(which);
    return which;
  };
  const fresh = (): void => {
    for (const k of used) if (drawings[k].sort !== "whole") used.delete(k);
  };
  const settle = (list: [number, number, number][], game: boolean): boolean =>
    list.some(([x, y]) => {
      if (held.some((h) => Math.hypot(h.x - x, h.y - y) < APART)) return false;
      const site = { x, y, along: wayOf(stone, x, y), game },
        before = [...used],
        marks = gathering(site, drawings, choice, paving, roll);
      if (!marks.length) {
        used.clear();
        for (const k of before) used.add(k);
        return false;
      }
      held.push({ x, y, rank: roll(), marks });
      fresh();
      return true;
    });
  for (const [kind, x, y, reach] of spots) {
    const list = paved
      .flatMap(([a, b, luck]) => {
        const off = Math.max(0, Math.hypot(a - x, b - y) - reach);
        return off <= NEAR ? [[a, b, off + luck * SECOND] as [number, number, number]] : [];
      })
      .sort((a, b) => a[2] - b[2]);
    settle(list.filter((_, k) => k % 7 === 0).slice(0, 6), kind !== "market");
  }
  if (!held.length && paved.length && roll() < HOMES)
    settle(
      Array.from({ length: 4 }, () => paved[Math.floor(roll() * paved.length)]),
      false,
    );
  return held;
};
