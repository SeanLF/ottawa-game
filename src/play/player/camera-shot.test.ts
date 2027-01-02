import assert from "node:assert/strict";
import { test } from "node:test";
import { overrideShot, seatedShot, travelShot } from "./camera-shot.ts";

test("the special states win in order: photo, blast, wreck, fall", () => {
  assert.equal(overrideShot(true, true, "car", true), "photo");
  assert.equal(overrideShot(false, true, "car", true), "fly");
  assert.equal(overrideShot(false, false, "car", true), "car");
  assert.equal(overrideShot(false, false, null, true), "down");
  assert.equal(overrideShot(false, false, null, false), null);
});

test("sitting or rushing looks through the eyes unless the shoulder camera keeps the seat's shot", () => {
  assert.equal(seatedShot(false, null), "eyes");
  assert.equal(seatedShot(true, null), "eyes");
  assert.equal(seatedShot(true, "car"), "car");
});

test("on foot the shoulder camera stays for air, rides and thrown falls before walking", () => {
  assert.equal(travelShot(false, false, true, "car", true), "eyes");
  assert.equal(travelShot(true, true, true, "car", true), "eyes");
  assert.equal(travelShot(true, false, true, "car", false), "fly");
  assert.equal(travelShot(true, false, false, "car", false), "car");
  assert.equal(travelShot(true, false, false, null, true), "thrown");
  assert.equal(travelShot(true, false, false, null, false), "walk");
});
