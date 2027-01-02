import assert from "node:assert/strict";
import { test } from "node:test";
import { heldOff, noseOff, offStands, passes, type Room, stature } from "./wall-clearance.ts";

const south = (_: number, y: number) => y < 0,
  corner = (x: number, y: number) => y < 0 || x > 0;
const reached = (wall: typeof south, x: number, y: number, dx: number, dy: number) => {
  for (let k = 0; k < 100; k += 1) {
    if (passes(wall, x, y, x + dx, y)) x += dx;
    if (passes(wall, x, y, x, y + dy)) y += dy;
  }
  return [x, y];
};

test("somebody pushed right against a wall can walk away from it and along it, but not into it", () => {
  assert.ok(reached(south, 0, 0.1, 0, 0.05)[1] > 4.9);
  assert.ok(reached(south, 0, 0.1, 0.05, 0)[0] > 4.9);
  assert.ok(reached(south, 0, 0.1, 0, -0.05)[1] >= 0.1);
});
test("somebody pushed into a corner gets out", () => {
  const [x, y] = reached(corner, -0.1, 0.1, -0.05, 0.05);
  assert.ok(x < -4.9 && y > 4.9);
});
test("an ordinary walk ends half a metre before the wall", () => {
  const [, y] = reached(south, 0, 3, 0, -0.05);
  assert.ok(y >= 0.5 && y < 0.56);
});
test("somebody inside a wall may walk out", () => assert.ok(reached(south, 0, -2, 0, 0.05)[1] > 2.9));

const him = { eye: 70, roof: 0, lift: 0, hop: 0, high: 1.7 },
  rail = (high: number) => [{ edges: new Float32Array([-20, 0, 20, 0, 0.01, high, 70, -1]) }];
test("a jump counts the same before and after it becomes a fall", () => {
  assert.deepEqual(stature({ ...him, hop: 1 }), stature({ ...him, lift: 1 }));
  assert.deepEqual(heldOff(rail(0.9), { x: 0, y: -0.1 }, stature({ ...him, hop: 1 }), false), [0, -0.1]);
  assert.ok(heldOff(rail(0.9), { x: 0, y: -0.1 }, stature({ ...him, hop: 0.8 }), false)[1] < -0.69);
});
test("only on foot does a jump carry him over a rail, on a board he stays on the bridge", () => {
  const jumps = { ...him, hop: 1 },
    before = { x: 0, y: -0.1 };
  assert.deepEqual(heldOff(rail(0.9), before, stature(jumps), true), [0, -0.1]);
  assert.ok(heldOff(rail(0.9), before, stature({ ...jumps, rides: true }), true)[1] < -0.41);
});
test("once his feet are over the side he falls past the rail, and the ground below is his floor", () => {
  const over = stature({ ...him, eye: 60, lift: 11 });
  assert.equal(over.feet, 71);
  assert.deepEqual(heldOff(rail(0.9), { x: 0, y: 0.1 }, over, false), [0, 0.1]);
});
test("the front of a long ride stops at the rail before its middle does", () => {
  const [, y] = noseOff(rail(0.9), { x: 0, y: -2 }, stature(him), Math.PI / 2, 2.3);
  assert.ok(Math.abs(y + 2.3) < 1e-6, `${y}`);
});

test("indoors nothing pushes him off the floor, and a jump may leave it", () => {
  const posts = [{ x: 0.1, y: 0, r: 0.3 }],
    room: Room = { ground: (x) => (x < 0.5 ? 0 : null), posts: () => posts },
    on = { floor: 0, up: 0, high: 1.7 };
  assert.deepEqual(offStands(room, [0.3, 0], { x: 0.3, y: 0 }, on), [0.3, 0]);
  assert.ok(offStands(room, [-0.1, 0], { x: -0.1, y: 0 }, on)[0] < -0.4);
  assert.ok(offStands(room, [0.3, 0], { x: 0.3, y: 0 }, { ...on, up: 0.1 })[0] > 0.5);
});
