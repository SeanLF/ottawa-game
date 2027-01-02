import { readFileSync } from "node:fs";
import { lathe } from "./masonry-parts.ts";
import type { sheet } from "./mesh-sheet.ts";
import { cast } from "./statues.ts";

const shapes = JSON.parse(readFileSync(new URL("./watchmen.json", import.meta.url), "utf8")),
  GREEN = [0.135, 0.165, 0.085],
  STONE = [0.11, 0.105, 0.1],
  FOOT = 0.42,
  FACE = Math.PI / 3;
export const watchmen = (s: ReturnType<typeof sheet>, x: number, y: number, detail: boolean) => {
  const [c, k] = [Math.cos(FACE), Math.sin(FACE)],
    way = ([a, b, z]: [number, number, number]) => [a * c - b * k, a * k + b * c, z];
  cast(
    s,
    shapes[detail ? "near" : "far"],
    way,
    (p: [number, number, number]) => {
      const q = way(p);
      return [q[0] + x, q[1] + y, q[2] + FOOT];
    },
    "bronze",
    GREEN,
  );
  const sides = detail ? 40 : 12;
  lathe(
    s,
    [x, y],
    [
      [0.6, -1],
      [0.6, FOOT],
    ],
    sides,
    0,
    "granite",
    STONE,
  );
  lathe(
    s,
    [x, y],
    [
      [0.6, FOOT],
      [0, FOOT + 0.001],
    ],
    sides,
    0,
    "granite",
    STONE,
  );
};
