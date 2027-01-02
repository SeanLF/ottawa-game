import assert from "node:assert/strict";
import { test } from "node:test";
import type { Sign } from "../../place/buildings/building-models/shop-signs.ts";
import { boardsOf, doorAt, wayOut } from "./shop-doors.ts";

const front = (name: string, x: number): Sign => [x, 0, x + 4, 0, 0, 3, name, "food_and_drink/restaurant"];
const row = [front("One", 0), front("Two", 4), front("Three", 40)];
test("he is before the front that is nearest to him, and before none in the middle of the street", () => {
  assert.equal(doorAt(row, 3, 2)?.[6], "One");
  assert.equal(doorAt(row, 5, 2)?.[6], "Two");
  assert.equal(doorAt(row, 5, 6), null);
  assert.equal(doorAt([], 5, 1), null);
});
test("a shop in a landmark without boards is silent, a station keeps nothing, and every other shop keeps its board", () => {
  const owners: Record<string, number | null> = { 2: 7, 6: 8, 42: null },
    split = (gone: boolean) => {
      const { signed, silent } = boardsOf(row, (x) => owners[x], {
        gone,
        nameless: (own) => own === 7 || own === 8,
        bare: new Set([7]),
      });
      return [signed.map((s) => s[6]), silent.map((s) => s[6])];
    };
  assert.deepEqual(split(false), [["Three"], ["One"]]);
  assert.deepEqual(split(true), [[], ["One"]]);
});
test("the way out of a front leads to where he stands, on either side of it", () => {
  const front = [0, 0, 10, 0, 0, 3, "Dealer", "x/auto_dealer"] as Parameters<typeof wayOut>[0];
  assert.deepEqual(
    [wayOut(front, 2, 1.5), wayOut(front, 2, -1.5)].map(({ at, out }) =>
      [...at, ...out.map(Math.round)].map((n) => n + 0),
    ),
    [
      [5, 0, 0, 1],
      [5, 0, 0, -1],
    ],
  );
});
