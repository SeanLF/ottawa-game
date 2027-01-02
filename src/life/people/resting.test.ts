import assert from "node:assert/strict";
import { test } from "node:test";
import { benchesOf, resting } from "./resting.ts";

const seats = Array.from({ length: 300 }, (_, k) =>
    [0, 0.6, 1.2].map((d) => ({ x: (k % 20) * 9 + d, y: Math.floor(k / 20) * 11, z: 60.45, face: 1.57 })),
  ).flat(),
  benches = benchesOf(seats),
  noon = { hour: 13, chill: 0, free: false };
test("three seats side by side are one bench, two benches are not", () => {
  assert.equal(benches.length, 300);
  assert.ok(benches.every((b) => b.length === 3));
});
test("old couples are on the benches at noon, side by side on one bench, few in the cold and nobody at night", () => {
  const now = resting(benches, noon),
    old = now.filter((r) => r.as === "old").length;
  assert.ok(old > now.length * 0.5 && now.length > 100);
  assert.ok(
    now.some(
      (a) => a.as === "old" && now.some((b) => b !== a && b.as === "old" && Math.hypot(a.x - b.x, a.y - b.y) < 0.7),
    ),
  );
  assert.ok(resting(benches, { ...noon, chill: 1 }).length < now.length * 0.25);
  assert.equal(resting(benches, { ...noon, hour: 2 }).length, 0);
});
test("whoever sits there at eleven still sits there at one", () => {
  const later = new Set(resting(benches, noon).map((r) => `${r.x},${r.y},${r.own}`));
  for (const r of resting(benches, { ...noon, hour: 11 })) assert.ok(later.has(`${r.x},${r.y},${r.own}`));
});
test("nobody shares a seat with anybody", () => {
  const now = resting(benches, noon);
  assert.equal(new Set(now.map((r) => `${r.x},${r.y}`)).size, now.length);
});
