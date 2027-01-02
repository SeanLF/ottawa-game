import assert from "node:assert/strict";
import { test } from "node:test";
import type { Member } from "./habits.ts";
import { letDown } from "./putdown.ts";

const one = (act: string, side = 0): Member => ({
  as: "adult",
  side,
  back: 0,
  act,
  carry: "",
  size: 1,
  brolly: false,
  dog: false,
});
test("when a rule takes over nobody stays on shoulders, held high or lying down", () => {
  assert.deepEqual(letDown(one("shoulders", 0.3)), { ...one("lead", 0.6), act: "lead" });
  assert.deepEqual(letDown(one("shoulders")), { ...one("lead", 0), act: "lead" });
  assert.deepEqual(letDown(one("high", 0.8)), { ...one("led", -0.52), act: "led" });
  assert.deepEqual(letDown(one("huddles", 0.2)), { ...one("stand", 0.6), act: "stand" });
  assert.deepEqual(letDown(one("sleeps")), { ...one("stand", 0), act: "stand" });
  assert.deepEqual(letDown(one("leans", 0.5)), { ...one("walk", 0.6), act: "walk" });
  assert.deepEqual(letDown(one("helps")), { ...one("walk", 0), act: "walk" });
  assert.deepEqual(letDown(one("carts", 0.1)), { ...one("walk", 0.6), act: "walk" });
  assert.equal(letDown(one("walk")), null);
  assert.equal(letDown(one("talk")), null);
});
