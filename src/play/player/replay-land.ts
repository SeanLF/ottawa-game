import { CELL, name } from "../../base/core/runtime-globals.ts";
import { pierce } from "../../place/buildings/passages/index.ts";
import { type Deck, layCity } from "../../place/ground/bridges/bridge-decks.ts";
import type { Block } from "../../place/ground/city-blocks/block.ts";
import { terrain } from "../../place/ground/city-blocks/terrain.ts";
import { settle } from "../../place/ground/stairs/index.ts";
import { dig } from "../../place/ground/underground/index.ts";
import { cityData } from "./replay-page.ts";

type Wall = [x0: number, y0: number, x1: number, y1: number];
export interface Plot {
  level?: number;
  ground?: (x: number, y: number) => number;
  solid?: (x: number, y: number) => boolean;
  tall?: (x: number, y: number) => number;
  water?: (x: number, y: number) => number | null;
  ice?: (x: number, y: number) => number | null;
  walls?: Wall[];
  posts?: { x: number; y: number; r: number; tall: number }[];
}
const GRID = 65,
  AROUND = 2;

const laid = (): void => {
  settle(cityData("stairs"));
  dig(cityData("under"));
  layCity(cityData<{ decks: Deck[] }>("bridges").decks);
  pierce(cityData("through"));
};

const groundOf = (plot: Plot, i: number, j: number): Float32Array => {
  const out = new Float32Array(GRID * GRID);
  for (let b = 0; b < GRID; b += 1)
    for (let a = 0; a < GRID; a += 1)
      out[b * GRID + a] = plot.ground?.(i * CELL + a * 2, j * CELL + b * 2) ?? plot.level ?? 60;
  return out;
};

const filled = (plot: Plot, i: number, j: number) => {
  const solid = new Uint8Array((CELL * CELL) / 8),
    tops = new Uint8Array(CELL * CELL);
  if (plot.solid || plot.tall)
    for (let b = 0; b < CELL; b += 1)
      for (let a = 0; a < CELL; a += 1) {
        const k = b * CELL + a,
          x = i * CELL + a + 0.5,
          y = j * CELL + b + 0.5;
        if (plot.solid?.(x, y)) solid[k >> 3] |= 128 >> (k & 7);
        tops[k] = plot.tall?.(x, y) ?? 0;
      }
  return { solid, tops };
};

const blockOf = (plot: Plot, i: number, j: number): Block => {
  const { water } = plot;
  return {
    i,
    j,
    n: GRID,
    ground: groundOf(plot, i, j),
    levels: null,
    ...filled(plot, i, j),
    edges: Float32Array.from((plot.walls ?? []).flat()),
    posts: (plot.posts ?? []).map((p) => ({ ...p, dream: false })),
    older: null,
    wet: water,
    waterKind: water && ((x: number, y: number) => (water(x, y) === null ? null : "canal")),
  } as Block;
};

export const provingGround = () => {
  laid();
  const blocks = new Map<string, Block>();
  let now: Plot = {};
  const land = terrain(blocks, {
    posts: () => [],
    gone: () => false,
    far: () => now.level ?? 60,
    pond: () => null,
    sea: () => null,
    house: () => 0,
    top: () => null,
    stands: () => "house",
  });
  const lay = (plot: Plot, x: number, y: number): void => {
    now = plot;
    blocks.clear();
    const ci = Math.floor(x / CELL),
      cj = Math.floor(y / CELL);
    for (let i = ci - AROUND; i <= ci + AROUND; i += 1)
      for (let j = cj - AROUND; j <= cj + AROUND; j += 1) blocks.set(name(i, j), blockOf(plot, i, j));
  };
  return { blocks, land, lay };
};
