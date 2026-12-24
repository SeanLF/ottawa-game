import assert from "node:assert/strict";
import { test } from "node:test";
import { pool } from "../player/wet.ts";
import { dry } from "./afoot.ts";

const basin = (x0: number, y0: number, x1: number, y1: number, z: number) => pool([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].flatMap(([x, y]) => [x, y, z, 0, 0, 0, 0, 0, 0]), [0, 1, 2, 0, 2, 3]), over = (wet: ReturnType<typeof basin>, deck = (_x: number, _y: number): number | null => null) => ({ deck, at: () => ({ wet }) });
test("nobody stands in a lock, but its gate walk and its walls are open", () => {
  const lock = over(basin(0, 0, 10, 40, 52), (_, y) => (y > 18 && y < 20 ? 54 : null));
  assert.equal(dry(lock, 5, 10), false);
  assert.equal(dry(lock, 5, 19), true);
  assert.equal(dry(lock, 11, 10), true);
});
test("a river bank ends at the water, and a bridge carries people across", () => {
  const river = over(basin(0, 0, 400, 30, 41), (x) => (x > 100 && x < 118 ? 55 : null));
  assert.deepEqual([[50, 31], [50, 29], [109, 15]].map(([x, y]) => dry(river, x, y)), [true, false, true]);
});
test("where no water is known, all ground is dry", () => { assert.equal(dry({ deck: () => null }, 1, 1), true); assert.equal(dry({ deck: () => null, at: () => undefined }, 1, 1), true); });
