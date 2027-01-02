import assert from "node:assert/strict";
import { test } from "node:test";
import { rows, type Vehicle } from "../player/move.ts";
import { alarm, type Fright } from "./bystander-fright.ts";

const crowd = Array.from({ length: 400 }, (_, own) => own),
  by = (ride: Vehicle, x: number, y: number, vy = 10, child = false) =>
    crowd.map((own) => alarm({ x, y, own, child }, { x: 0, y: 0, vx: 0, vy, dread: rows[ride].dread }));
const share = (list: ReturnType<typeof by>, act: Fright) => list.filter((s) => s?.act === act).length / list.length;
test("a monowheel frightens nearly everybody in its way, a scooter few", () => {
  assert.ok(share(by("monowheel", 1.5, 8), "startle") > 0.95);
  assert.ok(share(by("scooter", 1, 8), "startle") < 0.25);
});
test("some shake a fist, but only once it is past, and always the same ones", () => {
  const before = by("monowheel", 1.5, 8),
    after = by("monowheel", 1.5, -4),
    share2 = share(after, "fist");
  assert.equal(share(before, "fist"), 0);
  assert.ok(share2 > 0.3 && share2 < 0.5, `${share2}`);
  assert.deepEqual(after, by("monowheel", 1.5, -4));
});
test("whoever has a child with them holds an arm in front of it", () => {
  assert.equal(share(by("bike", 1.4, 8, 10, true), "shield"), 1);
});
test("heads turn further away than anybody jumps, and nobody minds a slow ride", () => {
  const far = by("monowheel", 6, 15);
  assert.ok(far.every((s) => s && !s.act));
  assert.ok(by("monowheel", 1, 3, 2).every((s) => s === null));
  assert.ok(by("monowheel", 1, 40).every((s) => s === null));
});
test("when the rider lies on the ground, everybody near looks at him", () => {
  const seen = crowd.map((own) =>
    alarm({ x: 9, y: 0, own, child: false }, { x: 0, y: 0, vx: 0, vy: 0, dread: 1, down: true }),
  );
  assert.ok(seen.every((s) => s && !s.act && s.x === 0));
});
