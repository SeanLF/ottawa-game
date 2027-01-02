import assert from "node:assert/strict";
import { test } from "node:test";
import { FIRST, fuses, LONGEST } from "./circuit-breaker.ts";

const bench = () => {
  let now = 0;
  const told: unknown[] = [],
    run = fuses(
      (e) => {
        told.push(e);
      },
      () => now,
    );
  return {
    run,
    told,
    wait: (ms: number) => {
      now += ms;
    },
  };
};
test("a part that throws in every frame leaves the rest of the frame alone and is not asked in every frame", () => {
  const { run, told, wait } = bench();
  let drawn = 0,
    asked = 0;
  for (let k = 0; k < 600; k += 1) {
    run(
      "neon",
      () => {
        asked += 1;
        throw new RangeError("Out of memory");
      },
      undefined,
    );
    drawn += 1;
    wait(1000 / 60);
  }
  assert.equal(drawn, 600);
  assert.ok(asked >= 4 && asked < 7, `${asked}`);
  assert.equal(told.length, asked);
});
test("a part that works again comes back, and its next fault rests briefly again", () => {
  const { run, wait } = bench();
  let bad = true;
  const part = () => {
    if (bad) throw new Error("no");
    return 7;
  };
  assert.equal(run("a", part, 0), 0);
  bad = false;
  assert.equal(run("a", part, 0), 0);
  wait(FIRST);
  assert.equal(run("a", part, 0), 7);
  bad = true;
  assert.equal(run("a", part, 0), 0);
  bad = false;
  wait(FIRST);
  assert.equal(run("a", part, 0), 7);
});
test("one part that rests does not hold another, and nothing rests longer than half a minute", () => {
  const { run, wait } = bench();
  for (let k = 0; k < 20; k += 1) {
    run(
      "a",
      () => {
        throw new Error("no");
      },
      0,
    );
    wait(LONGEST);
  }
  assert.equal(
    run("b", () => 1, 0),
    1,
  );
  assert.equal(
    run("a", () => 2, 0),
    2,
  );
});
