import assert from "node:assert/strict";
import { test } from "node:test";
import { fell } from "./fall-detection.ts";

test("one roof fall ends on landing and uses the vertical drop in metres", () => {
  const start = { z: 100, on: "roof" as const },
    air = { z: 97, on: null },
    done = { z: 91, on: "ground" as const },
    falling = fell(null, start, air);
  assert.equal(falling.event, null);
  const landed = fell(falling.from, air, done);
  assert.deepEqual(landed.event, { kind: "roof", much: 9 });
  assert.deepEqual(fell(landed.from, done, done), { from: null, event: null });
});

test("water entry fires once, and leaving the water arms the next entry", () => {
  const bank = { z: 63, on: "ground" as const },
    canal = { z: 60, on: "canal" as const },
    river = { z: 61, on: "river" as const };
  const entered = fell(null, bank, canal);
  assert.deepEqual(entered.event, { kind: "canal", much: 3 });
  assert.equal(fell(entered.from, canal, river).event, null);
  const bob = { z: 62, on: null, overWater: true };
  assert.equal(fell(fell(entered.from, canal, bob).from, bob, canal).event, null);
  const left = fell(entered.from, canal, bank);
  assert.equal(left.event, null);
  assert.deepEqual(fell(left.from, bank, river).event, { kind: "river", much: 2 });
});

test("stairs need an airborne descent, and walking down steps earns nothing", () => {
  const step = { z: 63, on: "stairs" as const },
    lower = { z: 62.8, on: "stairs" as const },
    air = { z: 62, on: null },
    ground = { z: 60, on: "ground" as const };
  assert.equal(fell(null, step, lower).event, null);
  assert.deepEqual(fell(fell(null, step, air).from, air, ground).event, { kind: "stairs", much: 3 });
});
