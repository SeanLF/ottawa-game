export const UNIT = 8,
  GROUND = 128,
  CELL = 512,
  TABLE = 512,
  WORDS = 12,
  MARGIN = 2048;
const HOME = "/models/far/",
  SEEN = 64;
/** One line of the index: where the piece lies, how many rows of each kind it holds, its first row in the table of houses, its height, and which edition of the file it is when it was made anew. */
export type Entry = [
  a: number,
  b: number,
  lines: number,
  streets: number,
  land: number,
  hard: number,
  houses: number,
  trees: number,
  crowns: number,
  start: number,
  top: number,
  edition?: number,
];
/** `wide` is the view: land, water, main roads and large houses. `near` is where he is: every street, garden and small house. */
export type Kind = "wide" | "near";
export type Index = Record<Kind, Entry[]> & { rows: number };
const SIDES: Record<Kind, number> = { wide: 4096, near: 2048 };
export interface Piece {
  kind: Kind;
  a: number;
  b: number;
  side: number;
  x: number;
  y: number;
  streets: number;
  houses: number;
  start: number;
  top: number;
  cells: Uint16Array;
  lines: Uint16Array;
  land: Uint16Array;
  tones: Uint8Array;
  hard: Uint16Array;
  table: Uint16Array;
  trees: Uint16Array;
  crowns: Uint8Array;
  high: Float32Array;
}
/** The ground of a piece, one height every 16 m, kept as steps from west to east. */
const levels = (steps: Int16Array): Float32Array => {
  const out = new Float32Array(steps.length);
  for (let k = 0, sum = 0; k < steps.length; k += 1) {
    sum = k % GROUND ? sum + steps[k] : steps[k];
    out[k] = sum / 50 + 20;
  }
  return out;
};
const split = (
  kind: Kind,
  raw: ArrayBuffer,
  [a, b, lines, streets, land, hard, houses, trees, crowns, start, top]: Entry,
): Piece => {
  let at = 0;
  const side = SIDES[kind],
    words = (n: number): Uint16Array => {
      const out = new Uint16Array(raw, at, n);
      at += n * 2;
      return out;
    },
    bytes = (n: number): Uint8Array => {
      const out = new Uint8Array(raw, at, n);
      at += n;
      return out;
    };
  const cells = words((side / CELL) ** 2),
    marks = words(lines * 6),
    soil = words(land * 2),
    paved = words(hard * 4),
    table = words(Math.ceil(houses / TABLE) * TABLE * WORDS),
    dots = words(trees * 4),
    ground = kind === "near" ? words(GROUND * GROUND) : new Uint16Array();
  return {
    kind,
    a,
    b,
    side,
    x: a * side - MARGIN,
    y: b * side - MARGIN,
    streets,
    houses,
    start,
    top,
    cells,
    lines: marks,
    land: soil,
    hard: paved,
    table,
    trees: dots,
    high: levels(new Int16Array(ground.buffer, ground.byteOffset, ground.length)),
    tones: bytes(land * 4),
    crowns: bytes(crowns),
  };
};
/** The pieces of one kind around him, nearest first; those far behind him are given back. */
export const pieces = (
  kind: Kind,
  index: Promise<Entry[]>,
  reach: number,
  came: (p: Piece) => void,
  went: (p: Piece) => void,
) => {
  const side = SIDES[kind],
    all = new Map<string, Piece>(),
    busy = new Set<string>(),
    away = (a: number, b: number, x: number, y: number): number =>
      Math.hypot(Math.max(a * side - x, 0, x - (a + 1) * side), Math.max(b * side - y, 0, y - (b + 1) * side));
  let list: { key: string; e: Entry }[] = [],
    done = { x: Infinity, y: Infinity };
  const known = index.then((entries) => {
    list = entries.map((e) => ({ key: `${e[0]}_${e[1]}`, e }));
  });
  const load = async (e: Entry, key: string): Promise<void> => {
    const r = await fetch(`${HOME}${kind}_${key}${e[11] ? `-${e[11]}` : ""}.bin`);
    if (!r.ok) throw new Error(`${r.url} ${r.status}`);
    const p = split(
      kind,
      await new Response((r.body as ReadableStream).pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(),
      e,
    );
    all.set(key, p);
    came(p);
  };
  /** Asks for the nearest piece that is missing, one at a time, and says whether there is still something to come. */
  const step = (x: number, y: number): boolean => {
    if (busy.size || !list.length) return true;
    if (Math.hypot(x - done.x, y - done.y) < SEEN) return false;
    for (const [key, p] of all)
      if (away(p.a, p.b, x, y) > reach * 1.25) {
        all.delete(key);
        went(p);
      }
    let next: { key: string; e: Entry } | null = null,
      least = reach;
    for (const one of list) {
      const d = all.has(one.key) ? Infinity : away(one.e[0], one.e[1], x, y);
      if (d < least) [next, least] = [one, d];
    }
    if (!next) {
      done = { x, y };
      return false;
    }
    const { key, e } = next;
    busy.add(key);
    load(e, key)
      .catch((error) => {
        console.warn("no far piece", String(error));
        list = list.filter((o) => o.key !== key);
      })
      .finally(() => {
        busy.delete(key);
      });
    return true;
  };
  const at = (x: number, y: number): Piece | undefined => all.get(`${Math.floor(x / side)}_${Math.floor(y / side)}`);
  const there = (x: number, y: number): boolean =>
    list.length > 0 && !list.some(({ key, e }) => !all.has(key) && away(e[0], e[1], x, y) === 0);
  return { all, known, step, there, at };
};
/** How large a house looks: its length counts a third of its height. */
export const sizeOf = (t: Uint16Array, k: number): number => {
  const o = k * WORDS;
  return Math.max(Math.max(t[o + 2], t[o + 3]) * 0.0035, (t[o + 5] - t[o + 4]) * 0.02);
};
/** In a cell the houses come largest first: how many of them are larger than this. */
export const larger = (t: Uint16Array, from: number, count: number, than: number): number => {
  let low = 0,
    high = count;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (sizeOf(t, from + mid) > than) low = mid + 1;
    else high = mid;
  }
  return low;
};
const PLOT = 64,
  PAD = 8;
/** Which simple house stands at a point: the houses of a piece are sorted once into plots of 64 m. */
export const standing = (
  at: (x: number, y: number) => Piece | undefined,
  gone: (p: Piece, k: number) => boolean = () => false,
) => {
  const plots = new WeakMap<Piece, Map<number, number[]>>(),
    key = (i: number, j: number): number => (j + PAD) * 256 + i + PAD;
  const sorted = ({ table: t, houses }: Piece): Map<number, number[]> => {
    const out = new Map<number, number[]>();
    for (let k = 0; k < houses; k += 1) {
      const o = k * WORDS,
        x = t[o] / UNIT - MARGIN,
        y = t[o + 1] / UNIT - MARGIN,
        r = Math.hypot(t[o + 2], t[o + 3]) / 200;
      for (let j = Math.floor((y - r) / PLOT); j <= Math.floor((y + r) / PLOT); j += 1)
        for (let i = Math.floor((x - r) / PLOT); i <= Math.floor((x + r) / PLOT); i += 1) {
          const had = out.get(key(i, j));
          if (had) had.push(k);
          else out.set(key(i, j), [k]);
        }
    }
    return out;
  };
  /** Height of the roof above the ground, or 0 where no house stands. */
  return (x: number, y: number): number => {
    const p = at(x, y);
    if (!p) return 0;
    const u = x - p.x,
      v = y - p.y,
      t = p.table,
      had = plots.get(p) ?? sorted(p);
    plots.set(p, had);
    let top = 0;
    for (const k of had.get(key(Math.floor((u - MARGIN) / PLOT), Math.floor((v - MARGIN) / PLOT))) ?? []) {
      if (gone(p, k)) continue;
      const o = k * WORDS,
        turn = ((t[o + 8] & 255) * Math.PI) / 256,
        dx = u - t[o] / UNIT,
        dy = v - t[o + 1] / UNIT,
        along = dx * Math.cos(turn) + dy * Math.sin(turn),
        across = dy * Math.cos(turn) - dx * Math.sin(turn);
      if (t[o + 4] < 100 && Math.abs(along) < t[o + 2] / 200 && Math.abs(across) < t[o + 3] / 200)
        top = Math.max(top, t[o + 5] / 50 + (t[o + 7] & 32767) / 50);
    }
    return top;
  };
};
