import assert from "node:assert/strict";
import test from "node:test";
import { budgetFor, evict, type Held, KEEP_MS, LIGHT } from "./audio-cache.ts";

const held = (id: string, bytes: number, used: number, loading = false): Held => ({ id, bytes, used, loading });

test("the phone budget is smaller than every other budget in bytes", () => {
  assert.equal(budgetFor(true), 24 * 1024 * 1024);
  assert.equal(budgetFor(false), 96 * 1024 * 1024);
  assert.ok(budgetFor(true) < budgetFor(false));
});
test("the clips not used for longest go until the total fits", () => {
  const now = 100_000,
    all = [held("old", 40, now - 50_000), held("new", 40, now - 5_000), held("mid", 40, now - 30_000)];
  assert.deepEqual(evict(all, 60, now, KEEP_MS, 0), ["old", "mid"]);
  assert.deepEqual(evict(all, 80, now, KEEP_MS, 0), ["old"]);
  assert.deepEqual(evict(all, 120, now, KEEP_MS, 0), []);
});
test("a clip asked for within the last 20 seconds or still decoding is never let go", () => {
  const now = 100_000,
    all = [
      held("recent", 60, now - KEEP_MS + 1),
      held("loading", 60, now - 50_000, true),
      held("ready", 60, now - KEEP_MS),
    ];
  assert.deepEqual(evict(all, 100, now, KEEP_MS, 0), ["ready"]);
  assert.deepEqual(evict(all, 50, now, KEEP_MS, 0), ["ready"]);
});
test("a light clip always stays, because a chime that is asked for once has to sound at once", () => {
  const all = [held("chime", LIGHT, 0), held("speech", LIGHT + 1, 0)];
  assert.deepEqual(evict(all, 0, 100_000), ["speech"]);
});
