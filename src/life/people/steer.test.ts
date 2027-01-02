import assert from "node:assert/strict";
import { test } from "node:test";
import { headingTo } from "./steer.ts";

const wall = (x: number, y: number, skin: number): boolean =>
  x > 5 + skin && x < 6 - skin && y > -3 + skin && y < 2 - skin;
const walk = (
  free: (x: number, y: number) => boolean,
  deep: (x: number, y: number) => boolean,
  goal: [number, number],
  steps = 400,
): [number, number] => {
  let x = 0,
    y = 0,
    face = 0;
  for (let k = 0; k < steps && Math.hypot(goal[0] - x, goal[1] - y) > 0.5; k += 1) {
    const way = headingTo(x, y, Math.atan2(goal[1] - y, goal[0] - x), face, free);
    if (way === null) break;
    face = way;
    x += Math.cos(way) * 0.1;
    y += Math.sin(way) * 0.1;
    assert.ok(deep(x, y), `inside the wall at ${x.toFixed(1)}, ${y.toFixed(1)}`);
  }
  return [x, y];
};
test("on open ground it goes straight", () => {
  assert.equal(
    headingTo(0, 0, 0.7, 0.7, () => true),
    0.7,
  );
});
test("it goes round a wall and never into it", () => {
  const [x, y] = walk(
    (a, b) => !wall(a, b, 0),
    (a, b) => !wall(a, b, 0.06),
    [12, 0],
  );
  assert.ok(Math.hypot(x - 12, y) < 0.6, `${x.toFixed(1)}, ${y.toFixed(1)}`);
});
test("walled in, it stands", () => {
  assert.equal(
    headingTo(0, 0, 0, 0, () => false),
    null,
  );
});
