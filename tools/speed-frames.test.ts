import assert from "node:assert/strict";
import { test } from "node:test";
import { extraIn, type Frame, type Profile } from "./speed-frames.ts";

test("the slowest frame tells how much longer each function ran there than usual", () => {
  const node = (id: number, functionName: string, children: number[] = []) => ({
      id,
      callFrame: { functionName },
      children,
    }),
    profile: Profile = {
      startTime: 0,
      nodes: [
        node(1, "(root)", [2, 3, 5]),
        node(2, "speedMark"),
        node(3, "draw", [4]),
        node(4, "shadow"),
        node(5, "(idle)"),
      ],
      samples: [2, 3, 5, 3, 4, 4, 3, 5],
      timeDeltas: [0, 10_000, 5000, 5000, 5000, 10_000, 10_000, 5000],
    },
    frames: Frame[] = [
      { at: 110, ms: 10, script: 5 },
      { at: 120, ms: 25, script: 25 },
      { at: 145, ms: 10, script: 0 },
    ];
  assert.deepEqual(extraIn(profile, frames, 100, 1), [
    ["draw", 20],
    ["shadow", 20],
  ]);
});
