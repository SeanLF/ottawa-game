import type * as THREE from "three";
import type { Block } from "../city/block";
import { CELL, HALF, me, name } from "../core";
import { type Lot, standing } from "../houses/lot";
import { outlines, type Side } from "../houses/outline";
import { airy } from "../through";
import type { Row } from "../houses/shape";
import type { Sign } from "../signs";
import type { Named } from "../streets";
import { houseOf, inTown, on, trades, type Plot, plotsOf, shopOf, type Stack, wallsOf } from "./stock";
import stock from "./stock.json";
import { smoke } from "./smoke";
import { type Kerbs, lines } from "./street";

/** `modern` says for each house of the block whether it makes room in the 1890s. */
type Known = Block & { readonly modern: readonly boolean[] };
type Height = (x: number, y: number) => number | null;
/** A house of the 1890s: where it stands, its height over its base, its base over the sea and its chimneys. */
export interface Home extends Plot { top: number; base: number; stacks: Stack[]; row: Row }
/** A block as it was: the same ground, but other houses, other names and other heights. All that asks a block for its houses can ask this one. */
export type Aged = Block & { homes: readonly Home[] };
const { lots } = stock, FAR = 26, HOUSED = / (Street|Avenue)$/;
/** How far is a place from the middle of a line of corners x, y, x, y? */
const beside = (line: readonly number[], x: number, y: number): number => { let least = Infinity; for (let k = 2; k < line.length; k += 2) { const ax = line[k - 2], ay = line[k - 1], ex = line[k] - ax, ey = line[k + 1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); least = Math.min(least, Math.hypot(ax + ex * t - x, ay + ey * t - y)); } return least; };
/** Does a tram run within reach? Shops stand there even where there is none today. */
const railed = (x: number, y: number): boolean => lines.some(({ line }) => line.some((b, k) => { if (!k) return false; const a = line[k - 1], ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(a[0] + ex * t - x, a[1] + ey * t - y) < lots.tram; }));
const middle = ({ a, b }: Pick<Side, "a" | "b">) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, nx: (b[1] - a[1]) / l, ny: -(b[0] - a[0]) / l }; };

export const aged = (block: Known, height: Height, near: Kerbs, names: readonly Named[]): Aged => {
  const { whole: W, feet: F, own, modern, i, j } = block, gone = new Set(modern.flatMap((m, k) => (m ? [k] : []))), stands = standing(W), x0 = i * CELL, y0 = j * CELL, homes: Home[] = [], signs: Sign[] = [];
  const walks = names.filter(([called, line]) => HOUSED.test(called) && beside(line, x0 + HALF, y0 + HALF) < CELL + FAR).map(([, line]) => line);
  const shops = block.signs.map(([ax, ay, bx, by]) => [(ax + bx) / 2, (ay + by) / 2] as const), trade = (x: number, y: number): boolean => trades(x, y) && (shops.some(([a, b]) => Math.hypot(a - x, b - y) < lots.near) || railed(x, y));
  const owner = (x: number, y: number): number => { let best = -1, least = 1.5; for (let k = 0; k < W.length; k += 8) { const ex = W[k + 2] - W[k], ey = W[k + 3] - W[k + 1], t = Math.max(0, Math.min(1, ((x - W[k]) * ex + (y - W[k + 1]) * ey) / (ex * ex + ey * ey || 1))), d = Math.hypot(W[k] + ex * t - x, W[k + 1] + ey * t - y); if (d < least) { least = d; best = W[k + 7]; } } return best; };
  for (const s of block.signs) { const [ax, ay, bx, by, base, top] = s, x = (ax + bx) / 2, y = (ay + by) / 2; if (!gone.has(owner(x, y))) { const { name: called, sort } = shopOf(x * 1.7 + y); signs.push([ax, ay, bx, by, base, top, called, sort]); } }
  for (const k of gone) {
    if (airy(own[k]) !== null || stock.clear.includes(own[k])) continue; // nothing stood under a covered way, nor where `clear` says so
    const taken = (x: number, y: number): boolean => stands(x, y, k), street = (side: Side): boolean => { const { x, y, nx, ny } = middle(side); for (let d = 1.5; d < FAR; d += 3) { if (taken(x + nx * d, y + ny * d)) return false; if ((near(x + nx * d, y + ny * d)?.off ?? Infinity) < 1 || walks.some((line) => beside(line, x + nx * d, y + ny * d) < lots.walk)) return true; } return false; };
    for (const plot of plotsOf(outlines(W, F, k), { street, taken, trade, seed: (Math.abs(own[k] * 0.61803) % 1) * 97 })) {
      if (!inTown(...plot.a) && (plot.use !== "back" || (plot.seed * 7.13) % 1 > stock.town.barns)) continue;
      const { row, top, stacks } = houseOf(plot), at = wallsOf(plot).map(([a]) => height(...a)), base = Math.min(...at.map((z) => z ?? Infinity));
      if (!Number.isFinite(base)) continue;
      homes.push({ ...plot, top, base, stacks, row });
      if (plot.use === "shop") { const { name: called, sort } = shopOf(plot.seed); signs.push([...plot.a, ...plot.b, base, top, called, sort]); }
    }
  }
  const all = [...own], walls: number[] = [], feet: number[] = [], news: (Lot & { row: Row; stacks: Stack[] })[] = [];
  for (let k = 0; k < W.length; k += 8) if (!gone.has(W[k + 7])) { walls.push(...W.subarray(k, k + 8)); feet.push(F[k / 4], F[k / 4 + 1]); }
  homes.forEach((h, n) => {
    const id = -(((i + 512) * 1024 + j + 512) * 512 + n + 1), sides = wallsOf(h);
    for (const [a, b] of sides) { const { x, y } = middle({ a, b }); walls.push(...a, ...b, 0, h.top, h.base, all.length); feet.push(Math.max(0, (height(x, y) ?? h.base) - h.base), 0); }
    news.push({ own: id, kind: 1, top: h.top, area: h.deep * Math.hypot(h.b[0] - h.a[0], h.b[1] - h.a[1]), at: [(h.a[0] + h.b[0]) / 2, (h.a[1] + h.b[1]) / 2], row: { ...h.row, own: id }, stacks: h.stacks });
    all.push(id);
  });
  const tops = Uint8Array.from(block.tops);
  if (gone.size) for (let v = 0; v < CELL; v += 1) {
    const y = y0 + v + 0.5, cuts: number[][] = [];
    for (let k = 0; k < W.length; k += 8) if (!W[k + 4] && gone.has(W[k + 7]) && W[k + 1] > y !== W[k + 3] > y) (cuts[W[k + 7]] ??= []).push(W[k] + ((y - W[k + 1]) / (W[k + 3] - W[k + 1])) * (W[k + 2] - W[k]));
    for (const line of cuts) if (line) { line.sort((a, b) => a - b); for (let k = 1; k < line.length; k += 2) for (let u = Math.max(0, Math.floor(line[k - 1] - x0)); u <= Math.min(CELL - 1, Math.ceil(line[k] - x0)); u += 1) tops[v * CELL + u] = 0; }
  }
  for (const h of homes) {
    const spots = wallsOf(h).map(([a]) => a), [u0, u1, v0, v1] = [Math.min(...spots.map((p) => p[0])) - x0, Math.max(...spots.map((p) => p[0])) - x0, Math.min(...spots.map((p) => p[1])) - y0, Math.max(...spots.map((p) => p[1])) - y0];
    for (let v = Math.max(0, Math.floor(v0)); v <= Math.min(CELL - 1, v1); v += 1) for (let u = Math.max(0, Math.floor(u0)); u <= Math.min(CELL - 1, u1); u += 1) if (on(h, x0 + u + 0.5, y0 + v + 0.5)) tops[v * CELL + u] = Math.round(h.top);
  }
  const mine = { own: all, whole: Float32Array.from(walls), feet: Float32Array.from(feet), lots: [...block.lots.filter((l) => !gone.has(own.indexOf(l.own))), ...news], signs, sign: null, tops, homes };
  return Object.create(block, Object.fromEntries(Object.entries(mine).map(([key, value]) => [key, { value, writable: true, enumerable: true }]))) as Aged;
};

/** The blocks of the old city, made one a call while he is there, the nearest first. A block still shows its houses of today until its older ones are ready. */
export const town = (scene: THREE.Scene, blocks: ReadonlyMap<string, Known>, height: Height, near: Kerbs, names: () => readonly Named[]) => {
  const up = new Map<string, Aged>(), of = new Map<string, Known>(), all = new Map<string, Block>(), fumes = smoke(scene, up);
  let best: Known | null = null, least = Infinity;
  const drop = (key: string): void => { const had = up.get(key); if (had?.sign) { const sign: THREE.Mesh = had.sign; sign.removeFromParent(); sign.userData.done(); had.sign = null; } up.delete(key); of.delete(key); };
  const left = (b: Known, key: string): void => { if (blocks.get(key) !== b) drop(key); }, over = (_: Block, key: string): void => { if (!blocks.has(key)) all.delete(key); };
  const waiting = (b: Known, key: string): void => {
    if (up.has(key)) return;
    if (all.get(key) !== b) all.set(key, b);
    const far = Math.hypot(b.i * CELL + HALF - me.x, b.j * CELL + HALF - me.y);
    if (far < least) { least = far; best = b; }
  };
  return {
    /** The blocks that have their older houses. */ up: up as ReadonlyMap<string, Aged>,
    /** All blocks, each as old as it is by now. */ all: all as ReadonlyMap<string, Block>,
    step: (): void => {
      fumes.step(performance.now());
      best = null; least = Infinity;
      of.forEach(left); all.forEach(over); blocks.forEach(waiting);
      const next = best as Known | null;
      if (!next) return;
      const key = name(next.i, next.j), old = aged(next, height, near, names());
      of.set(key, next); up.set(key, old); all.set(key, old);
    },
    leave: (): void => { if (!all.size) return; for (const key of [...up.keys()]) drop(key); all.clear(); fumes.clear(); },
  };
};
export type Town = ReturnType<typeof town>;
