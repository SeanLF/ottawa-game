import assert from "node:assert/strict";
import { test } from "node:test";
import { graded, rowOf } from "./grade.ts";
import { light } from "./light.ts";

test("an unknown or missing light row leaves the look untouched, and the rows stack as asked", () => {
  const plain = light(6, 15, 0),
    none = rowOf(null),
    miss = rowOf("z"),
    a = rowOf("a"),
    b = rowOf("b"),
    c = rowOf("c");
  assert.deepEqual(none, miss);
  assert.deepEqual(graded(plain, none), plain);
  assert.ok(a.fill < 1 && a.sun === 1 && a.exposure === 1 && a.ao === 1);
  assert.ok(b.fill <= a.fill && b.exposure < 1 && b.sun > 1 && b.warm[0] > b.warm[2]);
  assert.ok(c.fill === b.fill && c.sun === b.sun && c.exposure === b.exposure && c.ao > b.ao);
});
test("the graded night and snow stay lit, with less fill and lower exposure than now", () => {
  const night = light(10, 22, 0),
    snow = light(12, 13, 1),
    c = rowOf("c"),
    dark = graded(night, c),
    cold = graded(snow, c);
  assert.ok(dark.exposure > 0 && dark.exposure < night.exposure);
  assert.ok(dark.sky.every((v, k) => v > 0 && v < night.sky[k]));
  assert.ok(cold.sun.every((v) => v > 0) && cold.exposure < snow.exposure);
});
