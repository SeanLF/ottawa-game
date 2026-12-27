import assert from "node:assert/strict";
import test from "node:test";
import events from "./events.json" with { type: "json" };
import { carried, under, worn } from "./mix.ts";
import moments from "./moments.json" with { type: "json" };
import { used, weight } from "./steps.ts";

/** clips.ts brings every clip to AT, and the songs are cut to SONG, both in LUFS. */
const AT = -18,
  SONG = -20,
  HALF = 0.25,
  dB = (share: number): number => 20 * Math.log10(share);
test("his own feet lie under the music, on any ground, and are not lost: he found them too loud", () => {
  const music = SONG + dB(HALF * under);
  for (const [name, { loud }] of Object.entries(events))
    if (name.startsWith("step ")) {
      const step = AT + dB(loud * weight(1.4));
      assert.ok(step < music && step > music - 12, `${name} ${step.toFixed(1)} against ${music.toFixed(1)}`);
    }
  assert.ok(used(0) === 1 && used(40) < 0.6, "an even walk fades");
});
test("snow leaves his own steps alone and takes the edge off what is far", () => {
  assert.deepEqual(carried(0, 1), { loud: 1, high: 1 });
  assert.ok(carried(60, 1).loud < 0.6 && carried(60, 1).high < 0.5);
  assert.deepEqual(carried(60, 0), { loud: 1, high: 1 });
});
test("moving through a menu makes no sound, because he sees it move", () => {
  assert.ok(!("move" in moments.moments));
});
test("a wheel that clicks on and on is heard at first and then hardly: he found it annoying", () => {
  assert.ok(worn(0.5) === 1 && worn(5) < 0.45 && worn(20) < 0.16);
});
