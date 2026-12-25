import assert from "node:assert/strict";
import test from "node:test";
import place from "./airport.json" with { type: "json" };
import { cauldron } from "./cauldron.mjs";
import { garage } from "./garage.mjs";
import { sheet } from "./sheet.mjs";
import { terminal } from "./terminal.mjs";

const drawn = (x: number, y: number, draw: (s: ReturnType<typeof sheet>, fine: boolean) => void, fine: boolean) => { const s = sheet(x, y); draw(s, fine); return s.heap.solid; };
const THINGS = { cauldron: (f: boolean) => drawn(0, 0, (s, fine) => cauldron(s, 0, 0, fine), f), garage: (f: boolean) => drawn(402, 64, (s, fine) => garage(s, fine), f), terminal: (f: boolean) => drawn(2198, -10951, (s, fine) => terminal(s, fine), f) };
const heights = ({ at }: { at: number[] }) => at.filter((_, k) => k % 3 === 1);

test("no face of a thing is wound against its normal, and its far model is much smaller", () => {
  for (const [name, make] of Object.entries(THINGS)) for (const fine of [true, false]) {
    const { at, up, index } = make(fine);
    for (let k = 0; k < index.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((q) => [0, 1, 2].map((e) => at[index[k + q] * 3 + e])), u = b.map((v, q) => v - a[q]), w = c.map((v, q) => v - a[q]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      if (Math.hypot(...n) > 1e-6) assert.ok(n[0] * up[index[k] * 3] + n[1] * up[index[k] * 3 + 1] + n[2] * up[index[k] * 3 + 2] > 0, `${name} ${fine}`);
    }
    if (!fine) assert.ok(index.length * 2 < make(true).index.length, name);
  }
});
test("the leaf cauldron is as high as in the photos and its leaves stay within its circle", () => {
  const all = THINGS.cauldron(true), z = heights(all);
  assert.ok(Math.max(...z) > 5.8 && Math.max(...z) < 6.5);
  for (let k = 0; k < all.at.length; k += 3) assert.ok(Math.hypot(all.at[k], all.at[k + 2]) < 2.6);
});
test("the terminal has a roof as high as the scan and one gangway per long bridge", () => {
  const z = heights(THINGS.terminal(true));
  assert.ok(Math.abs(Math.max(...z) - 22.4) < 1);
  assert.ok(place.bridges.every(([a, b, c, d]) => Math.hypot(a - c, b - d) > 23));
});
