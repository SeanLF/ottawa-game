import { type Placed, piecesOf, placed, type Root, type Sort } from "../physics/body.ts";
import { rising } from "../physics/rising.ts";
import { chosen, type Manner, type Start } from "./choose.ts";

export interface Take {
  first: number;
  count: number /** Pictures in which he still lies. */;
  lies: number;
  old?: true;
  quick?: true;
}
/** Takes of one skeleton: `cells` has twelve numbers for each bone of each picture. */
export interface Takes {
  fps: number;
  takes: Readonly<Record<string, Take>>;
  cells: Float32Array;
  starts: readonly Start[];
}
export interface Getup {
  /** Where he will stand, and how he is drawn from now on. */ root: Root;
  take: string /** Seconds until he stands. */;
  lasts: number /** Seconds in which he goes over into the take. */;
  over: number /** How far the take is from how he lay, in radians, and how far he rolls over. */;
  off: number;
  rolls: number;
  at: (age: number, out: Float32Array) => void;
}
interface Way {
  manner?: Manner /** How fast he does it: 1 is as recorded. */;
  rate?: number;
  free?: (x: number, z: number) => boolean;
}
export const WIDE = 300;
const HERE: Root = { x: 0, y: 0, z: 0, turn: 0, size: 1 },
  /** Seconds that he takes to lie as in the take, and so many more for each radian that he rolls over. */ OVER = 0.3,
  ROLLS = 0.22,
  EACH = 3,
  /** How fast somebody does it who has a manner of his own but has to do it like the others. */ PACES: Record<
    Manner,
    number
  > = { old: 0.65, quick: 1.6 };
export const takesFrom = (
  sort: Sort,
  table: { fps: number; takes: Record<string, Take> },
  cells: Float32Array,
): Takes => {
  const starts = Object.entries(table.takes).flatMap(([take, { first, lies, old, quick }]) =>
    Array.from({ length: Math.floor(lies / EACH) + 1 }, (_, k): Start => {
      const picture = k * EACH,
        pieces: Placed[] = placed(),
        from = (first + picture) * WIDE;
      piecesOf(sort, cells.subarray(from, from + WIDE), HERE, pieces);
      return { take, picture, ...((old || quick) && { manner: old ? "old" : "quick" }), pieces };
    }),
  );
  return { ...table, cells, starts };
};
/** The takes of two files of one skeleton as one. */
export const joined = (sort: Sort, a: Takes, b: Takes): Takes => {
  const cells = new Float32Array(a.cells.length + b.cells.length),
    pictures = a.cells.length / WIDE;
  cells.set(a.cells);
  cells.set(b.cells, a.cells.length);
  return takesFrom(
    sort,
    {
      fps: a.fps,
      takes: {
        ...a.takes,
        ...Object.fromEntries(Object.entries(b.takes).map(([name, t]) => [name, { ...t, first: t.first + pictures }])),
      },
    },
    cells,
  );
};
/** How somebody gets up who lies there, from the bones as they are drawn: null when no take is there. `lay` is what they are drawn from. */
export const getup = (
  sort: Sort,
  { fps, takes, cells, starts }: Takes,
  bones: ArrayLike<number>,
  lay: Root,
  { manner, rate: asked = 1, free }: Way = {},
): Getup | null => {
  const lies = placed();
  piecesOf(sort, bones, lay, lies);
  const choice = chosen(lies, lay.size, starts, manner, free);
  if (!choice) return null;
  const { start, off, rolls } = choice,
    { first, count } = takes[start.take],
    rate = asked * (manner && !start.manner ? PACES[manner] : 1),
    root = { ...choice.root, y: lay.y },
    over = OVER + ROLLS * rolls,
    from = (first + start.picture) * WIDE,
    blend = rising(sort, Array.from(bones), lay, cells.subarray(from, from + WIDE), root),
    last = count - 1 - start.picture;
  return {
    root,
    take: start.take,
    over,
    off,
    rolls,
    lasts: over + last / fps / rate,
    at: (age, out) => {
      if (age < over) {
        blend(age / over, out);
        return;
      }
      const k = Math.min(last, (age - over) * fps * rate),
        whole = Math.floor(k),
        share = k - whole,
        a = from + whole * WIDE,
        b = whole < last ? a + WIDE : a;
      for (let n = 0; n < WIDE; n += 1) out[n] = cells[a + n] + (cells[b + n] - cells[a + n]) * share;
    },
  };
};
