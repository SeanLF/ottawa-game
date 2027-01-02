import assert from "node:assert/strict";
import { test } from "node:test";
import { read, write } from "./saved-ride.ts";

const known = (model: string): string | undefined => ({ firetruck: "truck", moving: "truck", sedan: "car" })[model];
test("after a reload he still sits in the fire truck and not in another truck", () => {
  const text = write({ ride: "truck", model: "firetruck", paint: "#b3201c" }, true);
  assert.deepEqual(read(text, "truck", known), {
    mount: { ride: "truck", model: "firetruck", paint: "#b3201c" },
    own: true,
  });
});
test("what he no longer rides, a model that is gone and broken text bring nothing back", () => {
  const text = write({ ride: "truck", model: "firetruck", paint: "#b3201c" }, false);
  for (const [t, ride] of [
    [text, "walk"],
    [text, "car"],
    [text?.replace("firetruck", "tank"), "truck"],
    ["{", "truck"],
    [null, "truck"],
    ["[1]", "truck"],
  ] as const)
    assert.equal(read(t ?? null, ride, known), null);
  assert.equal(write({ ride: "carriage", model: "buggy", paint: "" }, true), null);
});
