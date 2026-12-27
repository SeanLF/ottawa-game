import type { Side } from "../houses/outline.ts";
import place from "./place.json" with { type: "json" };
import { coveredBy, plotsOf, type Stretch } from "./plots.ts";
import { core, type Like, likeOf, pour, type Skin, type Soup } from "./soup.ts";
import { dress, type Lot } from "./street.ts";

export interface Site {
  sides: Side[];
  front: boolean[];
  shut: boolean[];
  free: boolean[];
  feet: number[];
  base: number;
  top: number;
  seed: number;
}
export interface Asked {
  key: string;
  turn: number;
  sites: Site[];
}
export interface Part {
  chunk: string;
  near: boolean;
  skin: Skin;
  at: Float32Array<ArrayBuffer>;
  tint: Uint16Array<ArrayBuffer>;
  uv: Float32Array<ArrayBuffer>;
  normal: Int8Array<ArrayBuffer>;
}
export interface Built {
  key: string;
  turn: number;
  parts: Part[];
  houses: number;
  ms: number;
}

const nameOf = (x: number, y: number): string => `${Math.floor(x / place.chunk)},${Math.floor(y / place.chunk)}`;
const originOf = (chunk: string): [number, number] => {
  const [i, j] = chunk.split(",").map(Number);
  return [i * place.chunk, j * place.chunk];
};

self.addEventListener("message", ({ data: { key, turn, sites } }: MessageEvent<Asked>) => {
  const from = performance.now(),
    soups = new Map<string, { near: Soup; far: Soup }>();
  const soupAt = (chunk: string) => {
    const had = soups.get(chunk) ?? { near: {}, far: {} };
    soups.set(chunk, had);
    return had;
  };
  let houses = 0;
  for (const { sides, front, shut, free, feet, base, top } of sites) {
    const rows = new Map<string, Lot[]>();
    for (const p of plotsOf(sides, front, place.deep, free)) {
      const side = sides.findIndex(
          (s) =>
            Math.abs((p.x - s.a[0]) * p.uy - (p.y - s.a[1]) * p.ux) < 0.01 &&
            (s.b[0] - s.a[0]) * p.ux + (s.b[1] - s.a[1]) * p.uy > 0,
        ),
        row = `${side}`;
      rows.set(row, [
        ...(rows.get(row) ?? []),
        {
          ...p,
          base: base + (feet[side] ?? 0),
          floors: Math.min(
            6,
            Math.max(2, Math.round(top / place.storey) + (p.seed % 5 === 0 ? 1 : 0) - (p.seed % 7 === 0 ? 1 : 0)),
          ),
        },
      ]);
    }
    const covered: Stretch[] = [],
      likes: Like[] = [];
    let low = top;
    for (const [side, row] of rows) {
      try {
        for (const house of dress(row)) {
          const chunk = nameOf(house.lot.x, house.lot.y),
            soup = soupAt(chunk);
          pour(soup.near, house, true, originOf(chunk));
          pour(soup.far, house, false, originOf(chunk));
          low = Math.min(low, house.b.eaves - 0.3 + house.lot.base - base);
          houses += 1;
          covered.push(...coveredBy(sides, Number(side), house.lot));
          likes.push(likeOf(house));
        }
      } catch (e) {
        console.warn("no generated houses", row[0].x, row[0].y, String(e));
      }
    }
    const chunk = nameOf(...sides[0].a),
      soup = soupAt(chunk);
    for (const s of [soup.near, soup.far]) core(s, sides, covered, likes, shut, base, low, originOf(chunk));
  }
  const parts = [...soups].flatMap(([chunk, both]) =>
    ([true, false] as const).flatMap((near) =>
      Object.entries(both[near ? "near" : "far"]).map(([skin, s]): Part => {
        const at = new Float32Array(s.at),
          normal = new Int8Array((s.at.length / 3) * 4);
        for (let k = 0; k < s.normal.length; k += 3) {
          const i = (k / 3) * 4;
          normal[i] = Math.round(s.normal[k] * 127);
          normal[i + 1] = Math.round(s.normal[k + 1] * 127);
          normal[i + 2] = Math.round(s.normal[k + 2] * 127);
        }
        return {
          chunk,
          near,
          skin: skin as Skin,
          at,
          tint: Uint16Array.from(s.tint, (v) => v * 65535),
          uv: new Float32Array(s.uv),
          normal,
        };
      }),
    ),
  );
  const built: Built = { key, turn, parts, houses, ms: performance.now() - from };
  postMessage(built, { transfer: parts.flatMap((p) => [p.at.buffer, p.tint.buffer, p.uv.buffer, p.normal.buffer]) });
});
