import assert from "node:assert/strict";
import { test } from "node:test";
import { flatAt, flight, footed, type Stair, standing, stepsOf, treadAt } from "./stair-flight.ts";

const plain: Stair = { id: 1, wide: 2, sort: 0, n: 10, at: [0, 0, 10, 9.8, 5, 0, 11.6, 9.8] },
  landing: Stair = {
    id: 2,
    wide: 2,
    sort: 0,
    n: 10,
    at: [0, 0, 10, 10, 3, 0, 10.8, 10, 8, 0, 10.8, 10, 11, 0, 11.6, 10],
  };

test("a stair has the steps the map counts, all of one height, and ends level with the top", () => {
  const f = flight(plain);
  assert.equal(f.risers.length, 10);
  assert.ok(Math.abs(treadAt(f, f.long) - 11.6) < 1e-6);
  assert.ok(f.risers.every((s, k) => !k || s > f.risers[k - 1]));
});
test("a stair drawn from the top down is the same stair", () => {
  const turned = flight({ ...plain, at: [5, 0, 11.6, 9.8, 0, 0, 10, 9.8] });
  assert.deepEqual(turned.risers, flight(plain).risers);
});
test("a tread is never lower than the ground line, so no grass comes through", () => {
  for (const f of [flight(plain), flight(landing)]) for (const c of f.cuts) assert.ok(treadAt(f, c.s) >= c.line - 1e-3);
});
test("where the ground is flat halfway up, the stair has a landing", () => {
  const f = flight(landing),
    gaps = f.risers.slice(1).map((s, k) => s - f.risers[k]);
  assert.ok(Math.max(...gaps) > 4.9);
  assert.equal(treadAt(f, 4), treadAt(f, 7));
});
test("a stair that starts with a nearly flat path has its first step where the slope begins", () => {
  const f = flight({ id: 3, wide: 2, sort: 0, n: 10, at: [0, 0, 10, 10, 6, 0, 10.04, 10, 9, 0, 11.6, 10] });
  assert.ok(f.risers[0] > 5.9, `first step at ${f.risers[0]}`);
});
test("people stand on a tread, and nobody stands on air beside, before or behind the stair", () => {
  const f = flight(plain);
  assert.ok(Math.abs(standing(f, 0.3, 0)! - 10.16) < 1e-6);
  assert.deepEqual([standing(f, 2, 1.4), standing(f, -0.2, 0), standing(f, 5.2, 0)], [null, null, null]);
});
test("walking up is a climb without a jump of more than a step", () => {
  const f = flight(plain);
  for (let x = 0.02; x < 4.98; x += 0.02)
    assert.ok(Math.abs(standing(f, x + 0.02, 0)! - standing(f, x, 0)!) < f.rise / 2);
});
test("a stair that bends keeps its width through the bend", () => {
  const f = flight({ ...plain, at: [0, 0, 10, 9, 3, 0, 10.8, 9, 3, 3, 11.6, 9] }),
    corner = f.cuts.find((c) => c.x === 3 && c.y === 0)!;
  assert.ok(Math.abs(Math.hypot(corner.nx, corner.ny) - Math.SQRT2) < 1e-6);
});
test("no step stands in a sharp corner: there the stair has a landing, and it still ends at the top", () => {
  const f = flight({ ...plain, wide: 2, at: [0, 0, 10, 9, 5, 0, 11.5, 9, 5, 5, 13, 9] }),
    reach = 1 + 0.32;
  assert.ok(f.risers.every((s) => s <= 5 - reach + 1e-6 || s >= 5 + reach - 1e-6));
  assert.equal(f.risers.length, 10);
  assert.ok(Math.abs(treadAt(f, f.long) - 13) < 1e-6);
  for (const c of f.cuts.slice(1)) assert.ok(treadAt(f, c.s) >= c.line - 1e-3);
});
test("the ground beside a stair stays on its side, whichever way the map draws the stair", () => {
  const up = flight({ ...plain, bank: [12, 9, 13, 10] }),
    down = flight({ ...plain, at: [5, 0, 11.6, 9.8, 0, 0, 10, 9.8], bank: [10, 13, 9, 12] });
  for (const f of [up, down]) {
    assert.deepEqual(f.cuts[0].bank, [12, 9]);
    assert.deepEqual(f.cuts[f.cuts.length - 1].bank, [13, 10]);
  }
});
test("two corners close together share the room between them", () => {
  const f = flight({ ...plain, at: [0, 0, 10, 9, 5, 0, 11, 9, 5, 1.5, 11.3, 9, 0, 1.5, 12.3, 9] });
  assert.ok(f.risers.every((s, k) => !k || s >= f.risers[k - 1]));
  assert.ok(f.risers.every((s) => s < 5 - 0.7 || s > 6.5 + 0.7));
});
test("a stair ends at its top, also when its length is a hair over a whole millimetre", () => {
  for (const long of [5.0004, 5.0006, 11.0827])
    for (const mid of [2, 3.0007]) {
      const f = flight({ ...plain, at: [0, 0, 10, 9.8, mid, 0, 10.6, 9.8, long, 0, 11.6, 9.8] }),
        last = f.cuts[f.cuts.length - 1];
      assert.ok(
        Math.abs(last.x - long) < 2e-3 && Math.abs(last.line - 11.6) < 1e-3,
        `the last cut lies at ${last.x}, height ${last.line}`,
      );
      assert.ok(f.cuts.every((c, k) => !k || c.x >= f.cuts[k - 1].x));
    }
});
test("a stair to the mouth of a tunnel leads down to its floor, and not up onto its roof", () => {
  const up: Stair = { ...plain, at: [0, 0, 66.9, 65, 6, 0, 66.9, 65, 9, 0, 68.3, 65] },
    down = footed(up, (x) => (x > 8 ? 64.5 : null)),
    f = flight(down);
  assert.equal(down.n, 15);
  assert.deepEqual([down.at[2], down.at[down.at.length - 2]], [66.9, 64.5]);
  assert.ok(Math.abs(f.foot - 64.5) < 1e-9 && Math.abs(treadAt(f, f.long) - 66.9) < 1e-6);
});
test("a stair that only missed the ramp by a little keeps its landing, and one that meets it stays as it is", () => {
  const low = footed(landing, (x) => (x < 1 ? 9.2 : null));
  const heights = low.at.filter((_, k) => k % 4 === 2),
    again = heights.slice(1).filter((z, k) => Math.abs(z - heights[k]) < 1e-9).length;
  assert.deepEqual([heights[0], heights[heights.length - 1], low.n], [9.2, 11.6, 15]);
  assert.ok(again > 2, "the landing is still level");
  assert.equal(
    footed(landing, (x) => (x < 1 ? 10.1 : null)),
    landing,
  );
});
test("a tread is drawn at one height from riser to riser, also where the map has a point just before the next one", () => {
  const f = flight(plain),
    before = f.risers[4] - 0.05;
  assert.ok(treadAt(f, before) > flatAt(f, before) + 0.01);
  assert.equal(flatAt(f, before), flatAt(f, f.risers[3] + 1e-3));
});
test("the side of a stair stays as high as the ground beside it until the ramp begins, and is low from there", () => {
  const deep = footed({ ...plain, bank: Array.from({ length: plain.at.length / 2 }, () => 20) }, (x) =>
      x < plain.at[0] + 1 ? 5 : null,
    ),
    sides = (deep.bank ?? []).map((z, k) => [deep.at[(k >> 1) * 4], z]);
  assert.ok(
    sides.length > 8 &&
      sides.every(([x, z]) => Math.abs(x - plain.at[0] - 1) < 0.6 || z === (x < plain.at[0] + 1 ? 5 : 20)),
    JSON.stringify(sides),
  );
});

test("standing needs no drawing cuts or source stair after packing", () => {
  const f = flight(plain),
    steps = stepsOf(f);
  f.cuts.length = 0;
  f.risers.length = 0;
  assert.equal(standing(steps, 0.3, 0), 10.16);
  assert.equal(standing(steps, 0.3, 1), 10.16);
  assert.equal(standing(steps, 0.3, 1.00001), null);
});
