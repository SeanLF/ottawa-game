import assert from "node:assert/strict";
import { test } from "node:test";
import { type Through, within } from "./open.ts";

/** The middle of Daly Avenue from Colonel By Drive to Nicholas Street, below the Rideau Centre. */
const LINE = [
    [382.9, 429],
    [398.9, 442.6],
    [424.8, 459.2],
    [475.8, 479.6],
    [518.8, 499.2],
  ] as const,
  CENTRE = 68588424;
test("Daly Avenue runs through below the Rideau Centre, with nothing in the way", {
  skip: process.env.CITY ? false : "needs the city server (CITY=http://127.0.0.1:8318)",
}, async () => {
  const list = (await (await fetch(`${process.env.CITY}/through`)).json()) as Through[],
    mine = list.filter((t) => t.house === CENTRE);
  for (let k = 1; k < LINE.length; k += 1)
    for (let s = 0; s <= 1; s += 0.05) {
      const [a, b] = [LINE[k - 1], LINE[k]],
        x = a[0] + (b[0] - a[0]) * s,
        y = a[1] + (b[1] - a[1]) * s;
      assert.ok(
        mine.some((t) => within(t.open, x, y) && t.z - t.floor > 3.5),
        `shut at ${x.toFixed(1)}, ${y.toFixed(1)}`,
      );
    }
  const { signs } = (await (await fetch(`${process.env.CITY}/tile/3/3`)).json()) as {
    signs: [number, number, number, number, number, number, string, string][];
  };
  assert.ok(
    !signs.some(([ax, ay, bx, by]) =>
      mine.some((t) => within(t.room, (ax + bx) / 2, (ay + by) / 2) || within(t.open, (ax + bx) / 2, (ay + by) / 2)),
    ),
    "a shop sign hangs over the road",
  );
});
