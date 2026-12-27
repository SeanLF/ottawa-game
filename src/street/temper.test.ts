import assert from "node:assert/strict";
import { test } from "node:test";
import { besides, hurries, frets, queued, tired } from "./temper.ts";

const luck = Array.from({ length: 200 }, (_, k) => k),
  does = (wait: number, behind = false) => new Set(luck.map((own) => frets(wait, 99, own, behind)));
test("a driver he blocks first flashes the lights, then honks, then leans on the horn", () => {
  assert.deepEqual([...does(0.9)], [null]);
  for (const own of luck) {
    const seen = Array.from({ length: 120 }, (_, k) => frets(k / 10, 99, own, false)).filter(
      (f, k, all) => f && f !== all[k - 1],
    );
    assert.deepEqual(seen, ["flash", "horn", "long"]);
  }
});
test("those behind do not see him: they begin later and only honk", () => {
  assert.deepEqual([...does(4, true)], [null]);
  for (let t = 0; t < 30; t += 0.5) assert.ok(!does(t, true).has("flash"));
  assert.ok(does(20, true).has("long"));
});
test("nobody honks without a pause", () => {
  for (const own of luck) for (let t = 0; t < 60; t += 1) assert.equal(frets(t, 2, own, false), null);
});
test("in the end they go round him", () => {
  assert.ok(luck.every((own) => !tired(1.9, own) && tired(4.1, own)));
});
test("a queue at a red light does not blame him", () => {
  const first = { him: true, by: null },
    second = { him: false, by: first },
    third = { him: false, by: second },
    light = { him: false, by: null };
  assert.deepEqual([first, second, third, light, { him: false, by: light }].map(queued), [1, 2, 3, 0, 0]);
  const ring: { him: boolean; by: unknown } = { him: false, by: null };
  ring.by = ring;
  assert.equal(queued(ring), 0);
});
test("with a free lane beside him they pass within seconds: at the kerb first, never against the traffic, and not at all on a street with one lane", () => {
  assert.ok(luck.every((own) => hurries(own) <= 2.4));
  assert.deepEqual(
    [besides(3, 0, 3.3), besides(3, 1, 3.3), besides(3, 2, 3.3), besides(1, 0, 3.3), besides(2, 7, 3)],
    [[-3.3], [-3.3, 3.3], [3.3], [], [3]],
  );
});
