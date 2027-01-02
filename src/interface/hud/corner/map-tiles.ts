import { addressOf, cornerOf } from "./map-coordinates.ts";
import type { Called, Square } from "./map-data-schema.ts";

export interface Packed {
  x: number;
  y: number;
  points: Int16Array | Int32Array;
  rings: Uint32Array;
  shapes: Uint32Array;
  boxes: Float32Array;
  names: { row: number; name: string; line: Int32Array; box: [number, number, number, number] }[];
  bytes: number;
}
const walked = (steps: readonly number[], put: (x: number, y: number) => void): void => {
  let x = 0,
    y = 0;
  for (let k = 0; k < steps.length; k += 2) {
    x += steps[k];
    y += steps[k + 1];
    put(x, y);
  }
};
const named = ([row, name, steps]: Called): Packed["names"][number] => {
  const line = new Int32Array(steps.length),
    box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  let k = 0;
  walked(steps, (x, y) => {
    line[k++] = x;
    line[k++] = y;
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], y);
  });
  return { row, name, line, box };
};
export const packed = ({ shapes, names }: Square, at: { x: number; y: number }): Packed => {
  const points: number[] = [],
    rings: number[] = [],
    table: number[] = [],
    boxes: number[] = [];
  let most = 0;
  for (const [group, closed, ...all] of shapes) {
    const box = [Infinity, Infinity, -Infinity, -Infinity],
      first = rings.length;
    for (const ring of all) {
      rings.push(points.length);
      walked(ring, (x, y) => {
        points.push(x, y);
        box[0] = Math.min(box[0], x);
        box[1] = Math.min(box[1], y);
        box[2] = Math.max(box[2], x);
        box[3] = Math.max(box[3], y);
      });
    }
    most = Math.max(most, ...box.map(Math.abs));
    table.push(group, closed, first, rings.length);
    boxes.push(...box);
  }
  rings.push(points.length);
  const out = {
    ...at,
    points: most < 32768 ? Int16Array.from(points) : Int32Array.from(points),
    rings: Uint32Array.from(rings),
    shapes: Uint32Array.from(table),
    boxes: Float32Array.from(boxes),
    names: names.map(named),
  };
  return {
    ...out,
    bytes:
      out.points.byteLength +
      out.rings.byteLength +
      out.shapes.byteLength +
      out.boxes.byteLength +
      out.names.reduce((n, { line }) => n + line.byteLength, 0),
  };
};
export type Fetched = (address: string) => Promise<Square>;
const fetched: Fetched = async (address) => {
  const r = await fetch(address);
  if (!r.ok || !r.body) throw new Error(`${address} ${r.status}`);
  return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).json() as Promise<Square>;
};
const KEPT = 6,
  AGAIN = 5000;
export const squares = (came: () => void, get: Fetched = fetched, clock: () => number = () => performance.now()) => {
  const all = new Map<string, Packed>(),
    busy = new Set<string>(),
    missed = new Map<string, number>();
  let gone = false;
  const load = async (key: string): Promise<void> => {
    busy.add(key);
    try {
      const one = packed(await get(addressOf(key)), cornerOf(key));
      if (!gone) all.set(key, one);
      missed.delete(key);
    } catch (e) {
      missed.set(key, clock() + AGAIN);
      console.warn("no lines for the corner map", String(e));
    } finally {
      busy.delete(key);
    }
    if (!gone) came();
  };
  const touch = (key: string): void => {
    const one = all.get(key);
    if (one) {
      all.delete(key);
      all.set(key, one);
    } else if (!busy.has(key) && !((missed.get(key) ?? 0) > clock())) void load(key);
  };
  const forget = (keys: readonly string[]): void => {
    const old = [...all.keys()].filter((key) => !keys.includes(key));
    for (const key of old.slice(0, Math.max(0, all.size - KEPT))) all.delete(key);
  };
  return {
    want: (keys: readonly string[]): { here: Packed[]; settled: boolean } => {
      keys.forEach(touch);
      forget(keys);
      return {
        here: keys.flatMap((key) => all.get(key) ?? []),
        settled: keys.every((key) => all.has(key) || missed.has(key)),
      };
    },
    bytes: (): number => [...all.values()].reduce((n, { bytes }) => n + bytes, 0),
    end: (): void => {
      gone = true;
      all.clear();
    },
  };
};
