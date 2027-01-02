import assert from "node:assert/strict";
import { test } from "node:test";
import { heard } from "./hearing.ts";

test("hearing puts a sound on the left or right and keeps its distance", () => {
  const listener = { x: 0, y: 0, look: 0 };
  assert.deepEqual(heard({ x: 0, y: 3 }, listener), { left: Math.sin(Math.PI / 2), far: 3 });
  assert.deepEqual(heard({ x: 0, y: -3 }, listener), { left: Math.sin(-Math.PI / 2), far: 3 });
  const turned = { x: 0, y: 0, look: Math.PI / 2 };
  assert.ok(Math.abs(heard({ x: 0, y: 3 }, turned).left) < 1e-12);
});
