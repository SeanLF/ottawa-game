// @ts-nocheck
/** The Three Watchmen by James Hart (7idansuu): three figures back to back under tall ringed hats, green bronze on a round foot of dark stone. The shape comes from watchmen-made.ts. */
import { readFileSync } from "node:fs";
import { lathe } from "./old.ts";
import { cast } from "./statues.ts";

const shapes = JSON.parse(readFileSync(new URL("./watchmen.json", import.meta.url))),
  GREEN = [0.135, 0.165, 0.085],
  STONE = [0.11, 0.105, 0.1],
  FOOT = 0.42,
  FACE = Math.PI / 3;
export const watchmen = (s, x, y, detail) => {
  const [c, k] = [Math.cos(FACE), Math.sin(FACE)],
    way = ([a, b, z]) => [a * c - b * k, a * k + b * c, z];
  cast(
    s,
    shapes[detail ? "near" : "far"],
    way,
    (p) => {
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
