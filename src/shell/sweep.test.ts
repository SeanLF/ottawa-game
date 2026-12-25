import assert from "node:assert/strict";
import { test } from "node:test";
import { sweeper } from "./sweep.ts";

const stand = (after: number, room = Infinity) => {
  let now = 0, dropped = 0, held = 0, gone = () => {};
  const broom = sweeper({ drop: () => { if (dropped >= room) return false; dropped += 1; held += 1; if (dropped % after === 0) gone(); return true; }, watch: (f) => { gone = f; }, rest: () => { held = 0; }, first: 100, early: 1000, every: 5000, most: 20, gap: 10 });
  return { run: (ms: number) => { for (const end = now + ms; now < end; now += 5) broom.step(now); return dropped; }, told: broom.told, held: () => held };
};
test("it waits, drops buffers until the browser has collected, then rests", () => {
  const { run, told, held } = stand(7);
  assert.equal(run(95), 0);
  assert.equal(run(500), 7);
  assert.equal(held(), 0);
  assert.equal(run(400), 7);
  assert.equal(run(600), 14);
  assert.equal(told().times, 2);
});
test("a browser that never collects is left alone after the most it may cost, for good", () => {
  const { run, told, held } = stand(1e9);
  assert.equal(run(900), 20);
  assert.equal(held(), 0);
  assert.equal(run(60_000), 20);
  assert.equal(told().times, 0);
});
test("a page that is refused a buffer stops asking, so the rest of the page keeps its room", () => {
  const { run } = stand(1e9, 4);
  assert.equal(run(60_000), 4);
});
test("after three rounds it takes its time", () => {
  const { run, told } = stand(3);
  run(3500);
  assert.equal(told().times, 3);
  run(3000);
  assert.equal(told().times, 3);
  run(2000);
  assert.equal(told().times, 4);
});
