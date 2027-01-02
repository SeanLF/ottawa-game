import assert from "node:assert/strict";
import { test } from "node:test";
import { playedRadio } from "./radio-signal.ts";

test("the radio signal plays two rush bursts around one square tone", () => {
  const calls: unknown[][] = [];
  let played: ((context: unknown) => void) | undefined;
  playedRadio({
    play: (callback: (context: unknown) => void) => {
      played = callback;
    },
    rush: (...args: unknown[]) => {
      calls.push(["rush", ...args.slice(1)]);
    },
    tone: (...args: unknown[]) => {
      calls.push(["tone", ...args.slice(1)]);
    },
  } as never);
  assert.ok(played);
  played({});
  assert.deepEqual(calls, [
    ["rush", 0.16, 0.12, 2600, 2200, undefined, 0, "bandpass"],
    ["tone", 0.1, 0.1, 1150, 1150, "square", undefined, 0.1],
    ["rush", 0.12, 0.5, 2100, 1700, undefined, 0.2, "bandpass"],
  ]);
});
