import assert from "node:assert/strict";
import { test } from "node:test";
import games from "../games.json" with { type: "json" };
import { fanned, NONE, notices, outOf, RUN, ran, refuge, runs, tempts } from "./zombie-ai.ts";

test("whoever came for him passes people by, unless they are in its way", () => {
  assert.ok(tempts(30, true) < 5 && tempts(1, true) === 1);
  assert.ok(tempts(30, false) > 20);
});
test("they come in a fan from far, straight at the end, and keep to the way near a corner", () => {
  assert.ok(fanned(0, 0, 20, 0) < -0.5 && fanned(0, 0, 20, 1) > 0.5);
  assert.ok(Math.abs(fanned(0, 0, 0.5, 1)) < 0.06);
  assert.ok(Math.abs(fanned(1.5, 0, 20, 1) - 1.5) < 0.3);
});
test("he stands between them and what they run from, and nobody runs past it to get there", () => {
  const from = { x: 10, y: 0 },
    him = { x: 0, y: 0 };
  for (const lot of [0, 0.3, 0.6, 0.99]) {
    const at = refuge({ x: 4, y: 3 }, from, him, lot) ?? assert.fail();
    assert.ok(at.x < -2 && Math.hypot(at.x, at.y) < 6);
  }
  assert.equal(refuge({ x: 14, y: 0 }, from, him, 0.5), null);
});
test("a row of hits grows while they follow quickly, and its best stays", () => {
  let run = NONE;
  for (const t of [0, 1, 2, 5]) run = ran(run, t);
  assert.deepEqual([runs(run, 6), runs(run, 5 + RUN + 1), run.best], [4, 0, 4]);
  run = ran(run, 60);
  assert.deepEqual([run.now, run.best], [1, 4]);
});
test("anybody notices one of them from eight metres, also behind his back", () => {
  const least = games.zombies.numbers.sight * 0.7;
  assert.ok(notices(8, 0, false) < least);
  assert.ok(notices(8, Math.PI, false) < least);
  assert.equal(notices(8, Math.PI, true), 8);
});
test("one that stands in something finds the nearest open ground, and one that stands free goes on", () => {
  const free = (x: number): boolean => x > 1;
  assert.equal(outOf(2, 0, free), null);
  assert.ok(Math.cos(outOf(0, 0, free) ?? Math.PI) > 0.8);
  assert.equal(
    outOf(0, 0, () => false),
    null,
  );
});
