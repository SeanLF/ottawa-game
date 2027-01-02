import assert from "node:assert/strict";
import { test } from "node:test";
import { sweeper } from "./periodic-check.ts";

const stand = (after: number, room = Infinity) => {
  let now = 0,
    asked = 0,
    whole = () => {};
  const broom = sweeper({
    ask: () => {
      if (asked >= room) return false;
      asked += 1;
      if (asked % after === 0) whole();
      return true;
    },
    watch: (f) => {
      whole = f;
    },
    first: 100,
    every: 1000,
    most: 6,
    gap: 10,
  });
  return {
    run: (ms: number) => {
      for (const end = now + ms; now < end; now += 5) broom.step(now);
      return asked;
    },
    told: broom.told,
    own: () => whole(),
  };
};
test("it waits, asks until everything is collected, rests, and asks again", () => {
  const { run, told } = stand(2);
  assert.equal(run(95), 0);
  assert.equal(run(400), 2);
  assert.equal(run(500), 2);
  assert.equal(run(400), 4);
  assert.equal(told().times, 2);
});
test("a browser that never collects is asked six times and then left alone", () => {
  const { run, told } = stand(1e9);
  assert.equal(run(60_000), 6);
  assert.equal(told().times, 0);
});
test("a browser that refuses is not asked again", () => {
  assert.equal(stand(1e9, 2).run(60_000), 2);
});
test("when the browser collects by itself, the next round waits its whole time", () => {
  const { run, own, told } = stand(1);
  run(50);
  own();
  assert.equal(run(900), 0);
  assert.equal(run(200), 1);
  assert.equal(told().times, 2);
});
