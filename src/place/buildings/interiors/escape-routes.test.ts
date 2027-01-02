import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cover,
  type Exit,
  type Floor,
  heads,
  type Map as Known,
  mapped,
  nearest,
  reacts,
  steps,
} from "./escape-routes.ts";
import type { Segment } from "./plan.ts";

const WALL: Segment = [0, -10, 0, 6],
  TABLE = { x: 5, y: 0, r: 1 };
const floor: Floor = {
  ground: (x, y) => Math.abs(x) < 12 && Math.abs(y) < 10,
  walls: [WALL],
  posts: (x, y) => (Math.hypot(x - TABLE.x, y - TABLE.y) < 4 ? [TABLE] : []),
};
const west: Exit = { at: [-10, 0], out: [-13, 0], rise: 0 },
  east: Exit = { at: [10, 0], out: [13, 0], rise: 0 };
const all = (exits: Exit[]): Known => {
  const work = mapped(0, 0, floor, exits, 20);
  while (true) {
    const got = work.next();
    if (got.done) return got.value;
  }
};
const runs = (known: Known, k: number, from: [number, number]): [number, number][] => {
  let [x, y] = from;
  const seen: [number, number][] = [from];
  for (let n = 0; n < 400; n += 1) {
    const way = heads(known.ways[k], x, y);
    if (way === null) break;
    x += Math.cos(way) * 0.2;
    y += Math.sin(way) * 0.2;
    seen.push([x, y]);
  }
  return seen;
};

test("whoever runs goes round walls and furniture and reaches the door", () => {
  const seen = runs(all([west]), 0, [8, -6]),
    [x, y] = seen[seen.length - 1];
  assert.ok(Math.hypot(x - west.at[0], y - west.at[1]) < 1);
  for (let k = 1; k < seen.length; k += 1)
    if (seen[k - 1][0] > 0 && seen[k][0] <= 0) assert.ok(seen[k][1] > 6, "through the wall");
  assert.ok(seen.every(([a, b]) => Math.hypot(a - TABLE.x, b - TABLE.y) > 0.6));
});
test("nobody takes the door behind the one with the weapon when there is another one", () => {
  const { ways } = all([west, east]),
    who = { x: 4, y: 7 };
  assert.deepEqual(nearest(ways, who, { x: 0, y: 9 })?.way.at, east.at);
  assert.deepEqual(nearest(ways, who, { x: 9, y: 3 })?.way.at, west.at);
});
test("a place behind a wall without a door has no way out", () => {
  const { ways } = all([west]);
  assert.equal(nearest(ways, { x: 30, y: 0 }, { x: 0, y: 0 }), null);
});
test("staff goes down, children run, and without a way out everybody ducks", () => {
  for (let own = 0; own < 50; own += 1) {
    assert.equal(reacts({ staff: true, child: false, leaves: true, own }), "ducks");
    assert.equal(reacts({ staff: false, child: true, leaves: true, own }), "runs");
    assert.equal(reacts({ staff: false, child: true, leaves: false, own }), "ducks");
  }
  const many = Array.from({ length: 200 }, (_, own) =>
    reacts({ staff: false, child: false, leaves: true, own }),
  ).filter((r) => r === "runs").length;
  assert.ok(many > 100 && many < 180);
});
test("cover is on the far side of the furniture", () => {
  const { open } = all([west]),
    spot = cover([TABLE], open, { x: 6, y: 2 }, { x: 2, y: 0 });
  assert.ok(spot && spot[0] > TABLE.x + TABLE.r);
});
test("somebody at a table finds the floor beside it", () => {
  const { open } = all([west]),
    spot = steps(open, { x: 5.5, y: 0 });
  assert.ok(spot && open(...spot));
});
