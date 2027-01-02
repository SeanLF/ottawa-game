import assert from "node:assert/strict";
import { test } from "node:test";
import { type Spot, stirred, taken } from "./stick-input.ts";
import { carried, meant } from "./toggle-or-hold.ts";

const moves = (spots: [x: number, at: number][], steering = false) => {
  let trail: Spot[] = [],
    real = false;
  for (const [x, at] of spots) {
    const next = stirred(trail, { x, y: 0, at }, steering);
    trail = next.trail;
    real ||= next.real;
  }
  return real;
};
test("a nudge of the mouse is not a hand on the mouse, a real movement is", () => {
  assert.equal(
    moves([
      [0, 0],
      [4, 16],
      [9, 32],
      [11, 48],
    ]),
    false,
  );
  assert.equal(
    moves([
      [0, 0],
      [5, 16],
      [12, 32],
    ]),
    true,
  );
});
test("a table that shakes for a minute never adds up to a movement", () => {
  assert.equal(moves(Array.from({ length: 600 }, (_, n) => [n * 3, n * 100])), false);
  assert.equal(
    moves([
      [0, 0],
      [300, 5000],
    ]),
    false,
  );
});
test("there and back again within the time counts, because the hand was on it", () => {
  assert.equal(
    moves([
      [0, 0],
      [13, 60],
      [1, 120],
    ]),
    true,
  );
});
test("while he steers with a stick the mouse says nothing", () => {
  assert.equal(
    moves(
      [
        [0, 0],
        [200, 50],
      ],
      true,
    ),
    false,
  );
});
test("the controller takes over with a new press, not with a button that has been down all along", () => {
  assert.equal(taken(new Set(), new Set(["Gamepad_Left2D"])), true);
  assert.equal(taken(new Set(["Gamepad_RightTriggerAxis"]), new Set(["Gamepad_RightTriggerAxis"])), false);
  assert.equal(taken(new Set(["Gamepad_RightTriggerAxis"]), new Set()), false);
});

test("the trigger that brought him down does not take his gun out when he lands", () => {
  let came = false;
  const go = (down: boolean, high: boolean): boolean => {
    came = carried(came, down, high);
    return down && !came && !high;
  };
  assert.deepEqual(
    [go(true, true), go(true, false), go(true, false), go(false, false), go(true, false)],
    [false, false, false, false, true],
  );
});
test("the trigger that gave the car gas does not make him fly when the car is a wreck and he stands beside it", () => {
  let held: "drives" | "flies" | null = null;
  const flies = (down: boolean, now: "drives" | "flies"): boolean => {
    held = meant(held, down, now);
    return down && held === now && now === "flies";
  };
  assert.deepEqual(
    [flies(true, "drives"), flies(true, "flies"), flies(true, "flies"), flies(false, "flies"), flies(true, "flies")],
    [false, false, false, false, true],
  );
});
