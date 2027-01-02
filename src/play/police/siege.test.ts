import assert from "node:assert/strict";
import { test } from "node:test";
import french from "../../interface/app/fr.json" with { type: "json" };
import { due, mayShoot, place, siege, watched } from "./siege.ts";

const DOOR = { x: 10, y: 5, out: 0.7 };
test("they stand before the door in a half circle, look at it and leave room between them", () => {
  const all = Array.from({ length: 10 }, (_, k) => place(DOOR, k));
  for (const [k, p] of all.entries()) {
    assert.ok(
      (p.x - DOOR.x) * Math.cos(DOOR.out) + (p.y - DOOR.y) * Math.sin(DOOR.out) > 1,
      `${k} is before the house`,
    );
    assert.ok(Math.cos(p.face - Math.atan2(DOOR.y - p.y, DOOR.x - p.x)) > 0.999, `${k} looks at the door`);
    for (const q of all.slice(k + 1)) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 1.3);
  }
});
test("they change to another door only when it is clearly nearer", () => {
  const a = { at: [0, 0] as [number, number] },
    b = { at: [20, 0] as [number, number] };
  assert.equal(watched([a, b], { x: 2, y: 0 }, null), a);
  assert.equal(watched([a, b], { x: 11, y: 0 }, a), a);
  assert.equal(watched([a, b], { x: 16, y: 0 }, a), b);
  assert.equal(watched([], { x: 0, y: 0 }, a), null);
});
test("two come in after a while, and others only a while after the last one", () => {
  let on = 0,
    last = -Infinity,
    came: number[] = [];
  const runs = (from: number, to: number): void => {
    for (let t = from; t < to; t += 1.5)
      if (due(t, { since: 0, last, on })) {
        on += 1;
        last = t;
        came.push(t);
      }
  };
  runs(0, 60);
  assert.equal(came.length, siege.pair);
  assert.ok(came[0] >= siege.after && came[1] - came[0] < 4);
  on = 0;
  came = [];
  last = 100;
  runs(105, 160);
  assert.ok(came.length === siege.pair && came[0] > 100 + siege.after);
});
test("what they say is there in French", () => {
  for (const line of [...siege.says, ...siege.plain, siege.asks]) assert.ok(line in french, line);
});
test("whoever comes in waits for the weapon to be put away before the first shot, and not again after that", () => {
  assert.equal(mayShoot(100, 0.9, 100), 100 + siege.patience);
  assert.equal(mayShoot(130, 0.9, 100), 130.9);
});
