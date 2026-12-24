import * as THREE from "three";

export const SIDE = 4096, UNIT = 8, GROUND = 256;
const EDGE = SIDE / 2, HOME = "/models/far/";
/** One line of index.json: where the square lies, how many rows of each kind it holds, how many houses are larger than each step, and its height. */
export type Entry = [a: number, b: number, lines: number, major: number, streets: number, land: number, hard: number, houses: number, trees: number, crowns: number, over3: number, over6: number, over12: number, over24: number, top: number];
export interface Square { a: number; b: number; x: number; y: number; major: number; streets: number; lines: Uint16Array; land: Uint16Array; tones: Uint8Array; hard: Uint16Array; bodies: Uint16Array; skins: Uint8Array; seeds: Float32Array; trees: Uint16Array; crowns: Uint8Array; high: Float32Array; over: number[]; top: number }
/** The ground of a square, one height every 16 m, kept as steps from west to east. */
const levels = (steps: Int16Array): Float32Array => {
  const out = new Float32Array(steps.length);
  for (let k = 0, sum = 0; k < steps.length; k += 1) { sum = k % GROUND ? sum + steps[k] : steps[k]; out[k] = sum / 50 + 20; }
  return out;
};
const split = (raw: ArrayBuffer, [a, b, lines, major, streets, land, hard, houses, trees, crowns, ...rest]: Entry): Square => {
  let at = 0;
  const words = (n: number): Uint16Array => { const out = new Uint16Array(raw, at, n); at += n * 2; return out; }, bytes = (n: number): Uint8Array => { const out = new Uint8Array(raw, at, n); at += n; return out; };
  const seeds = new Float32Array(raw, 0, houses);
  at = houses * 4;
  return { a, b, x: a * SIDE - EDGE, y: b * SIDE - EDGE, major, streets, seeds, lines: words(lines * 6), land: words(land * 2), hard: words(hard * 4), bodies: words(houses * 8), trees: words(trees * 4), high: levels(new Int16Array(words(GROUND * GROUND).buffer, at - GROUND * GROUND * 2, GROUND * GROUND)), tones: bytes(land * 4), skins: bytes(houses * 4), crowns: bytes(crowns), over: rest.slice(0, 4), top: rest[4] };
};
const away = ([a, b]: readonly number[], x: number, y: number): number => Math.hypot(Math.max(a * SIDE - x, 0, x - (a + 1) * SIDE), Math.max(b * SIDE - y, 0, y - (b + 1) * SIDE));
/** The squares around him, nearest first; those far behind him are given back. */
export const squares = (reach: number, came: (s: Square) => void, went: (s: Square) => void) => {
  const all = new Map<string, Square>(), busy = new Set<string>();
  let index: Entry[] = [];
  const known = fetch(`${HOME}squares.json`).then((r) => r.json()).then((list: Entry[]) => { index = list; });
  const load = async (e: Entry, key: string): Promise<void> => {
    const r = await fetch(`${HOME}square_${e[0]}_${e[1]}.bin`);
    if (!r.ok) throw new Error(`${r.url} ${r.status}`);
    const s = split(await new Response((r.body as ReadableStream).pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(), e);
    all.set(key, s);
    came(s);
  };
  /** One more square at most, and never more than `loads` at a time. */
  const step = (x: number, y: number, loads = 1): void => {
    for (const [key, s] of all) if (away([s.a, s.b], x, y) > reach * 1.25) { all.delete(key); went(s); }
    if (busy.size >= loads) return;
    const next = index.filter((e) => !all.has(`${e[0]}_${e[1]}`) && !busy.has(`${e[0]}_${e[1]}`)).map((e) => ({ e, d: away(e, x, y) })).filter(({ d }) => d < reach).sort((p, q) => p.d - q.d).slice(0, loads - busy.size);
    for (const { e } of next) {
      const key = `${e[0]}_${e[1]}`;
      busy.add(key);
      load(e, key).catch((error) => { console.warn("no far square", String(error)); index = index.filter((o) => o !== e); }).finally(() => { busy.delete(key); });
    }
  };
  const there = (x: number, y: number): boolean => index.length > 0 && !index.some((e) => away(e, x, y) === 0 && !all.has(`${e[0]}_${e[1]}`));
  const at = (x: number, y: number): Square | undefined => all.get(`${Math.floor(x / SIDE)}_${Math.floor(y / SIDE)}`);
  return { all, known, step, there, at };
};
const PLOT = 64, ROWS = SIDE / PLOT;
/** Which simple house stands at a point: the houses of a square are sorted once into plots of 64 m. */
export const standing = (at: (x: number, y: number) => Square | undefined) => {
  const plots = new WeakMap<Square, Map<number, number[]>>();
  const sorted = (s: Square): Map<number, number[]> => {
    const out = new Map<number, number[]>();
    for (let k = 0; k < s.seeds.length; k += 1) {
      const o = k * 8, x = s.bodies[o] / UNIT - EDGE, y = s.bodies[o + 1] / UNIT - EDGE, r = Math.hypot(s.bodies[o + 2], s.bodies[o + 3]) / 200;
      for (let j = Math.floor((y - r) / PLOT); j <= Math.floor((y + r) / PLOT); j += 1) for (let i = Math.floor((x - r) / PLOT); i <= Math.floor((x + r) / PLOT); i += 1) { const key = (j + 8) * (ROWS + 16) + i + 8, had = out.get(key); if (had) had.push(k); else out.set(key, [k]); }
    }
    plots.set(s, out);
    return out;
  };
  /** Height of the roof above the ground, or 0 where no house stands. */
  return (x: number, y: number): number => {
    const s = at(x, y);
    if (!s) return 0;
    const u = x - s.x, v = y - s.y, list = (plots.get(s) ?? sorted(s)).get((Math.floor((v - EDGE) / PLOT) + 8) * (ROWS + 16) + Math.floor((u - EDGE) / PLOT) + 8);
    let top = 0;
    for (const k of list ?? []) {
      const o = k * 8, turn = (s.skins[k * 4] * Math.PI) / 256, dx = u - s.bodies[o] / UNIT, dy = v - s.bodies[o + 1] / UNIT, along = dx * Math.cos(turn) + dy * Math.sin(turn), across = dy * Math.cos(turn) - dx * Math.sin(turn);
      if (s.bodies[o + 4] < 100 && Math.abs(along) < s.bodies[o + 2] / 200 && Math.abs(across) < s.bodies[o + 3] / 200) top = Math.max(top, s.bodies[o + 5] / 50 + (s.bodies[o + 7] & 32767) / 50);
    }
    return top;
  };
};
