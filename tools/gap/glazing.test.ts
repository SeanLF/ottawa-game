import assert from "node:assert/strict";
import { test } from "node:test";
import told from "./courtyard.json" with { type: "json" };
import { onGlazing } from "./glazing.ts";
import { placed, type Triple } from "./placed.ts";

const on = (...at: Triple): boolean => onGlazing(placed(at, told.turn), told, 0.25);

test("the glass over the courtyard is told from the chimneys that stand through it and from the roofs around it", () => {
  assert.deepEqual([on(0.25, 24.4, 20.25), on(0.25, 20.6, -1.5), on(-27.5, 19, 20)], [true, true, true]);
  assert.deepEqual(
    [on(20, 29.7, -1.6), on(20, 18, -1.6), on(0.25, 0, 20.25), on(-36, 18.25, 20)],
    [false, false, false, false],
  );
});
