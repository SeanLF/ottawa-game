import assert from "node:assert/strict";
import test from "node:test";
import { frameOf } from "./standin.ts";

test("the draw calls are those of this picture, not the passes since the page opened", () => {
  const render = { calls: 44_109, frameCalls: 12, drawCalls: 1200, triangles: 5, points: 0, lines: 0, timestamp: 0 },
    frame = frameOf({ render });
  assert.equal(frame.calls, 1200);
  render.drawCalls = 7;
  assert.equal(frame.calls, 7);
});
