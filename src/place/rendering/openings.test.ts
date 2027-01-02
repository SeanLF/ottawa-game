import assert from "node:assert/strict";
import { test } from "node:test";
import { lights, shut } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { openings, partWall } from "./openings.ts";

const nodes = (root: unknown): unknown[] => {
  const all: unknown[] = [];
  (root as { traverse: (visit: (node: unknown) => void) => void }).traverse((node) => all.push(node));
  return all;
};
test("a wall window reads the opening hours and the share of lit rooms", () => {
  const read = nodes(openings(partWall()).lit);
  assert.ok(read.includes(shut));
  assert.ok(read.includes(lights));
});
