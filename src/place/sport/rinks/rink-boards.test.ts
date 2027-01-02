import assert from "node:assert/strict";
import { test } from "node:test";
import { solidAt } from "../../../base/core/solid-volume.ts";
import { loopOf } from "./loop-paths.ts";
import { boardsOf } from "./rink-boards.ts";

test("the rink boards cover their full panels at rink elevation and leave the gate open", () => {
  const loop = loopOf([
      [0, 0],
      [4, 0],
      [4, 4],
      [0, 4],
    ]),
    panels = boardsOf(loop, { thick: 0.12, tall: 1.07, level: 80, ground: () => 79.6, skip: (mid) => mid < 1 });
  assert.equal(panels.length, 15);
  assert.equal(panels[0].along[0], 1);
  const panel = panels[0].solid,
    { from, to } = panel.footprint,
    x = (from[0] + to[0]) / 2,
    y = (from[1] + to[1]) / 2;
  assert.equal(solidAt(panel, { x, y, feet: 80.8 })?.blocks, true);
  assert.equal(solidAt(panel, { x, y, feet: 81.1 })?.blocks, false);
  assert.equal(solidAt(panel, { x, y, feet: 76, head: 78 })?.blocks, false);
  assert.equal(solidAt(panel, { x, y })?.standing, null);
});
