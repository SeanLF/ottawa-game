import assert from "node:assert/strict";
import { test } from "node:test";
import { newer, seldom, touches, unseen } from "./update-prompt.ts";

test("a new version comes by itself in a hidden tab, or after 90 quiet seconds, but never while he plays, has said later or holds a phone", () => {
  const rows: [hidden: boolean, quiet: number, playing: boolean, by: boolean][] = [
    [true, 0, false, true],
    [true, 0, true, false],
    [false, 0, false, false],
    [false, 89, false, false],
    [false, 90, false, true],
    [false, 900, true, false],
  ];
  for (const [hidden, quiet, playing, by] of rows) {
    assert.equal(unseen({ hidden, quiet, playing }), by, JSON.stringify({ hidden, quiet, playing }));
    assert.equal(unseen({ hidden, quiet, playing, later: true }), false);
    assert.equal(unseen({ hidden, quiet, playing, held: true }), false);
  }
});
test("mouse, keys, a changed controller and his own movement count as touches, a trigger that is stuck does not", () => {
  let clock = 0;
  const h = touches(() => clock * 1000),
    at = (seconds: number, job: () => void) => {
      clock = seconds;
      job();
      return h.quiet();
    };
  assert.equal(
    at(100, () => {}),
    100,
  );
  assert.equal(at(100, h.touch), 0);
  assert.equal(
    at(200, () => h.felt(["R2"], [0, 0], false)),
    0,
  );
  assert.equal(
    at(290, () => h.felt(["R2"], [0, 0], false)),
    90,
  );
  assert.equal(
    at(300, () => h.felt(["R2", "A"], [0, 0], false)),
    0,
  );
  assert.equal(
    at(310, () => h.felt(["R2"], [0, 0], false)),
    0,
  );
  assert.equal(
    at(400, () => h.felt(["R2"], [0, 0], true)),
    0,
  );
  assert.equal(
    at(410, () => h.felt(["R2"], [0.04, -0.04], false)),
    10,
  );
  assert.equal(
    at(420, () => h.felt(["R2"], [0.06, 0], false)),
    0,
  );
});
test("asking counts only while a new version waits", () => {
  let heard = 0;
  const stop = newer.on(() => {
    heard += 1;
  });
  newer.ask();
  assert.deepEqual([newer.get().asked, heard], [false, 0]);
  newer.wait(true);
  newer.wait(true);
  newer.ask();
  assert.deepEqual([newer.get(), heard], [{ waits: true, asked: true, later: false, calm: true }, 2]);
  stop();
});
test("the public page asks for a new version when somebody comes back, but not twice within ten minutes", () => {
  let clock = 0,
    asked = 0;
  const back = seldom(
    () => {
      asked += 1;
    },
    600,
    () => clock,
  );
  for (const [at, all] of [
    [1, 0],
    [599, 0],
    [600, 1],
    [700, 1],
    [1199, 1],
    [1200, 2],
  ]) {
    clock = at;
    back();
    assert.equal(asked, all, String(at));
  }
});
