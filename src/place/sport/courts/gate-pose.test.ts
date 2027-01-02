import assert from "node:assert/strict";
import { test } from "node:test";
import { solidAt } from "../../../base/core/solid-volume.ts";
import { gatePose } from "./gate-pose.ts";

test("the court gate blocks across the entrance when shut and along the leaf when open", () => {
  const at = { x: 10, y: 20, z: 70, turn: Math.PI / 2 },
    shut = gatePose(at, 0, false),
    open = gatePose(at, 1, false),
    entrance = { x: 10, y: 20, feet: 70, head: 71.7 };

  assert.equal(solidAt(shut.solid, entrance)?.blocks, true);
  assert.equal(solidAt(open.solid, entrance), null);
  const half = { x: open.x + Math.cos(open.turn) * 0.55, y: open.y + Math.sin(open.turn) * 0.55 };
  assert.equal(solidAt(open.solid, { ...entrance, ...half })?.blocks, true);
  assert.equal(solidAt(open.solid, { ...half, feet: 66, head: 68 })?.blocks, false);
});
