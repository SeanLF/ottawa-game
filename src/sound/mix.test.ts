import assert from "node:assert/strict";
import test from "node:test";
import events from "./events.json" with { type: "json" };
import { carried, under } from "./mix.ts";
import moments from "./moments.json" with { type: "json" };
import { weight } from "./steps.ts";

/** clips.ts brings every clip to AT, and the songs are cut to SONG, both in LUFS. */
const AT = -18, SONG = -20, HALF = 0.25, dB = (share: number): number => 20 * Math.log10(share);
test("he hears his own feet over the music, on any ground, while he only walks", () => {
  const music = SONG + dB(HALF * under);
  for (const [name, { loud }] of Object.entries(events)) if (name.startsWith("step ")) assert.ok(AT + dB(loud * weight(1.4)) > music, `${name} ${(AT + dB(loud * weight(1.4))).toFixed(1)} against ${music.toFixed(1)}`);
});
test("snow leaves his own steps alone and takes the edge off what is far", () => {
  assert.deepEqual(carried(0, 1), { loud: 1, high: 1 });
  assert.ok(carried(60, 1).loud < 0.6 && carried(60, 1).high < 0.5);
  assert.deepEqual(carried(60, 0), { loud: 1, high: 1 });
});
test("moving through a menu makes no sound, because he sees it move", () => { assert.ok(!("move" in moments.moments)); });
