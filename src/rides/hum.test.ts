import assert from "node:assert/strict";
import { test } from "node:test";
import { pitched, VOICES } from "./hum.ts";

test("an engine climbs through a gear, drops at the next one, and never leaves its range", () => {
  for (const voice of Object.values(VOICES)) {
    const at = (v: number): number => pitched(voice, v, 1);
    assert.equal(at(0), voice.idle);
    for (const top of voice.gears.slice(0, -1)) assert.ok(at(top - 0.1) > at(top + 0.1) + 5, `${top}`);
    for (let v = 0; v < 60; v += 0.5) assert.ok(at(v) >= voice.idle && at(v) <= voice.red);
  }
});
