import assert from "node:assert/strict";
import { test } from "node:test";
import { GRADE, graded } from "./colour-grade.ts";
import { light } from "./sun-light.ts";

test("the sun stands further above the shade than in the plain light", () => {
  const plain = light(6, 15, 0),
    now = graded(plain);
  assert.ok(now.sun[1] / now.sky[1] > (1.8 * plain.sun[1]) / plain.sky[1]);
  assert.ok(now.sun[0] / now.sun[2] > plain.sun[0] / plain.sun[2]);
});
test("night and snow stay lit", () => {
  for (const plain of [light(10, 22, 0), light(12, 13, 1)]) {
    const now = graded(plain);
    assert.ok(now.exposure > 0.7 * plain.exposure && now.exposure < plain.exposure);
    assert.ok(now.sky.every((v, k) => v > 0.5 * plain.sky[k]));
  }
  assert.ok(GRADE.fill > 0.5);
});
