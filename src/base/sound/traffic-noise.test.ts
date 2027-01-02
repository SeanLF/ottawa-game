import assert from "node:assert/strict";
import { test } from "node:test";
import { doppler, nearest, sortOf } from "./traffic-noise.ts";

const at = { x: 0, y: 0, v: 10, dx: 1, dy: 0 };
test("whatever rolls is told apart by what it is, in both times", () => {
  assert.equal(sortOf({ ...at, fleet: "cars", tall: 1.5 }, false), "car");
  assert.equal(sortOf({ ...at, fleet: "cars", tall: 3.2 }, false), "heavy");
  assert.equal(sortOf({ ...at, door: 0 }, false), "heavy");
  assert.equal(sortOf({ ...at, door: -1 }, false), null, "the rear part of a bus has no second engine");
  assert.equal(sortOf({ ...at, id: "rail-mid", door: 0 }, false), "train");
  assert.equal(sortOf({ ...at, fleet: "carts", team: {} }, true), "cart");
  assert.equal(sortOf({ ...at, team: {} }, true), "tram", "a horse tram runs on rails");
  assert.equal(sortOf({ ...at, fleet: "bikes" }, true), "bike");
});
test("only the nearest are heard, the nearest first", () => {
  const all = [30, 5, 60, 12, 20].map((x) => ({ x, y: 0 }));
  assert.deepEqual(
    nearest(all, 0, 0, 3, 45).map(({ x }) => x),
    [5, 12, 20],
  );
  assert.deepEqual(
    nearest(all, 0, 0, 9, 25).map(({ x }) => x),
    [5, 12, 20],
  );
});
test("a car sounds higher while it comes and lower when it goes", () => {
  assert.ok(doppler(at, { x: 20, y: 0 }) > 1.02 && doppler(at, { x: -20, y: 0 }) < 0.98);
  assert.equal(doppler(at, { x: 0, y: 20 }), 1);
  assert.equal(doppler(at, { x: 0, y: 0 }), 1);
});
