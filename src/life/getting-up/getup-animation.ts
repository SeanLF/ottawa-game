import { type Placed, piecesOf, placed, type Root, type Sort } from "../physics/ragdoll-pieces.ts";
import { rising } from "../physics/standing-up.ts";
import { chosen, type Manner, type Start } from "./recovery-choice.ts";

export interface Take {
  first: number;
  count: number;
  lies: number;
  old?: true;
  quick?: true;
}
export interface Takes {
  fps: number;
  takes: Readonly<Record<string, Take>>;
  cells: Float32Array;
  starts: readonly Start[];
}
export interface Getup {
  root: Root;
  take: string;
  lasts: number;
  over: number;
  off: number;
  rolls: number;
  at: (age: number, out: Float32Array) => void;
}
interface Way {
  manner?: Manner;
  rate?: number;
  free?: (x: number, z: number) => boolean;
}
export const WIDE = 300;
const HERE: Root = { x: 0, y: 0, z: 0, turn: 0, size: 1 },
  OVER = 0.3,
  ROLLS = 0.22,
  EACH = 3,
  PACES: Record<Manner, number> = { old: 0.65, quick: 1.6 };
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
