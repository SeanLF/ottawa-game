import assert from "node:assert/strict";
import { test } from "node:test";
import type { Sign } from "../../buildings/building-models/shop-signs.ts";
import { corrected, hatches, huts } from "./shops.ts";

test("the café of the note hangs on its own house, and the one of the same name on Bank Street stays", () => {
  const elgin = [
      107.08,
      284.2,
      98.96,
      289.13,
      75.06,
      23.28,
      "Little Victories Coffee Roasters",
      "food_and_drink/coffee_shop",
    ] as const,
    other = [
      -320.38,
      5.84,
      -313.87,
      9.69,
      71,
      12,
      "Little Victories Coffee Roasters",
      "food_and_drink/coffee_shop",
    ] as const;
  const [moved, kept] = corrected([[...elgin], [...other]]);
  assert.ok(Math.hypot((moved[0] + moved[2]) / 2 - 89.57, (moved[1] + moved[3]) / 2 - 294.93) < 0.5);
  const facing = ([ax, ay, bx, by]: readonly (number | string)[]) =>
    Math.atan2(-(Number(bx) - Number(ax)), Number(by) - Number(ay));
  assert.ok(Math.abs(facing(moved) - facing(elgin)) < 0.05, "it faces the same street");
  assert.deepEqual(moved.slice(4), elgin.slice(4));
  assert.deepEqual(kept, [...other]);
});
test("no restaurant stands on Parliament Hill, and the same name elsewhere stays", () => {
  const at = (x: number, y: number): Sign =>
    [x, y, x + 4, y - 8, 73, 6, "Wendy's", "food_and_drink/restaurant"] as unknown as Sign;
  assert.deepEqual(
    corrected([at(-424.05, 200.06), at(373.33, -137.76)]).map((s) => s[0]),
    [373.33],
  );
});
test("BeaverTails hangs on no house, sells at the hatch of its hut, and looks at the same street", () => {
  const wall: Sign = [391.81, 742.73, 398.22, 746.21, 66, 8, "BeaverTails", "food_and_drink/bakery"],
    elsewhere: Sign = [0, 0, 6, 0, 66, 8, "BeaverTails", "food_and_drink/bakery"];
  assert.deepEqual(corrected([wall, elsewhere]), [elsewhere]);
  const [hut, ...more] = huts([wall, elsewhere]),
    way = (s: Sign) => Math.atan2(-(s[2] - s[0]), s[3] - s[1]);
  assert.equal(more.length, 0);
  assert.ok(Math.abs(way(hut) - way(wall)) < 0.05 && Math.hypot(hut[0] - wall[0], hut[1] - wall[1]) > 5);
  assert.deepEqual(hut.slice(4), wall.slice(4));
  assert.deepEqual(
    hatches.map((h) => h[6]),
    ["BeaverTails", "Lois 'N' Frima's Ice Cream"],
  );
});
