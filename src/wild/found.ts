import table from "./found.json" with { type: "json" };
import { type Kind, type Lofted, ROWS } from "./loft.ts";

/** One body that somebody else made: which file, how it lies in it, and where neck, legs and antlers begin, in metres. */
export interface Found {
  file: string;
  ahead: string;
  up: string;
  size: number;
  middle: readonly number[];
  /** The line from the back of the jaw to the crown: before it all is head. `melts`: over how much of the neck it goes over. */
  jaw: readonly number[];
  crown: readonly number[];
  melts: number;
  coat: string /** Which corners are antlers: pieces of their own, or whatever lies over a line that climbs with the way from the middle, in a corner of the picture. */;
  horns: {
    shells?: boolean;
    box?: readonly number[];
    over?: number;
    from?: number;
    slope?: number;
  } /** Where in the picture its eyes get their colour, if they are pieces of their own. */;
  eyes?: readonly number[] /** Without its antlers. */;
  bare?: boolean /** How much of its tail is left. */;
  dock?: number;
  /** Before which x, how near the middle and over which height the tail lies. */ tail: readonly number[] /** Rounds off what its maker left with edges. */;
  smooth?: boolean;
  legs: readonly { low: number; high: number; ankle: readonly number[]; line: readonly (readonly number[])[] }[];
  /** How its maker bent it, in degrees, where that is not the way it stands here. */ made?: {
    neck?: number[];
    tail?: number[];
  };
}
export const found = table as unknown as Partial<Record<Kind, Found>>;
export const FOUND = Object.keys(found) as Kind[];
const COATS = [...new Set(FOUND.map((kind) => found[kind]!.coat))],
  FILE = "/wild/found-1",
  FINE = 7000,
  WIDE = ROWS * 4;
export const PELTS = { file: `${FILE}.webp`, size: 1024, many: COATS.length };
export const peltOf = (kind: Kind): number => COATS.indexOf(found[kind]!.coat);

/** Near and far net of each kind, one after the other: how many corners and indices, then the cells in steps of a seventh of a millimetre, then the indices. */
export const pack = (nets: readonly { cells: Float32Array; index: readonly number[] }[]): Uint8Array => {
  const parts = [new Uint8Array(new Uint32Array(nets.flatMap((n) => [n.cells.length / WIDE, n.index.length])).buffer)];
  for (const n of nets) {
    if (n.cells.some((v) => Math.abs(v * FINE) > 32767)) throw new Error("a cell does not fit");
    parts.push(
      new Uint8Array(Int16Array.from(n.cells, (v) => Math.round(v * FINE)).buffer),
      new Uint8Array(Uint16Array.from(n.index).buffer),
    );
  }
  const all = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.length;
  }
  return all;
};
export const unpack = (data: ArrayBuffer, kinds = FOUND.length): Lofted[][] => {
  const head = new Uint32Array(data, 0, kinds * 4);
  let at = head.byteLength;
  return Array.from({ length: kinds }, (_, k) =>
    [0, 1].map((far) => {
      const [count, many] = head.subarray((k * 2 + far) * 2),
        cells = Float32Array.from(new Int16Array(data, at, count * WIDE), (v) => v / FINE),
        index = [...new Uint16Array(data, at + count * WIDE * 2, many)];
      at += count * WIDE * 2 + many * 2;
      return { cells, index, count };
    }),
  );
};
export const bodies = async (): Promise<Lofted[][]> => {
  const r = await fetch(`${FILE}.bin`);
  if (!r.ok) throw new Error(`${FILE}.bin ${r.status}`);
  return unpack(await r.arrayBuffer());
};
