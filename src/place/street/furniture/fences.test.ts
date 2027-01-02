import assert from "node:assert/strict";
import { test } from "node:test";
import { overPost } from "../../../base/core/body-collision.ts";
import { barrier, type Line, panels, run, without } from "./fences.ts";

const bent: Line = [0, 150, 40, 11000, 100, 1000, 0, 0, 500];
test("a line is told from the corner of its block, each point from the one before", () => {
  assert.deepEqual(run(bent, -1, 2), [
    [-18, 257],
    [-8, 257],
    [-8, 262],
  ]);
});
test("panels join without a gap, reach both ends and are stretched by less than a third", () => {
  const list = panels(bent, -1, 2, ["fence_board"]),
    ends = list.map((p) => p.ends ?? assert.fail("no ends"));
  assert.deepEqual(ends[0].slice(0, 2), [-18, 257]);
  assert.deepEqual(
    ends[ends.length - 1].slice(2).map((v) => Math.round(v * 100) / 100),
    [-8, 262],
  );
  ends.slice(1).forEach((e, k) => assert.ok(Math.hypot(e[0] - ends[k][2], e[1] - ends[k][3]) < 1e-9));
  for (const p of list) assert.ok(p.long > 0.7 && p.long < 1.34, `${p.long}`);
});
test("a panel that touches the border of its block asks its own block for the ground", () => {
  const [last] = panels([0, 100, 1, 12600, 200, 200, 0], 0, 0, ["fence_low"]);
  assert.ok((last.ends ?? [0, 0, 128])[2] < 128);
});
test("nobody gets through a fence, wherever they come from", () => {
  const b = barrier();
  b.add(
    [
      [0, 0],
      [30, 7],
      [30, 60],
    ],
    1,
  );
  for (let k = 0; k <= 100; k += 1)
    for (const side of [-1, 1]) {
      const x = (30 * k) / 100,
        y = (7 * k) / 100,
        l = Math.hypot(30, 7),
        q = b.posts(x - (7 / l) * 0.3 * side, y + (30 / l) * 0.3 * side, 1.6);
      assert.ok(
        q.some((p) => Math.hypot(p.x - x, p.y - y) < 0.31),
        `open at ${x}`,
      );
    }
});
test("a fence out of reach is not told", () => {
  const b = barrier();
  b.add(
    [
      [0, 0],
      [30, 0],
    ],
    1,
  );
  assert.equal(b.posts(15, 3, 1.6).length, 0);
});
test("a gate is one stiff leaf that stands on the ground of its hinge", () => {
  const list = panels([0, 100, 7, 500, 500, 0, 190], 0, 0, ["gate_bars"]);
  assert.equal(list.length, 1);
  assert.deepEqual([list[0].x, list[0].y, list[0].foot, list[0].ends], [5, 5.95, [5, 5], undefined]);
  assert.ok(Math.abs(list[0].long - 1.9 / 1.2) < 1e-9);
});
test("a fence goes where it runs along the water and stays where it leaves it", () => {
  const line: Line = [2, 180, 5, 100, 100, 1000, 0, 1000, 0, 0, 1000],
    left = without(line, 0, 0, (x, y) => x < 11.5 && y < 5);
  assert.deepEqual(left, [[2, 180, 5, 1100, 100, 1000, 0, 0, 1000]]);
  assert.deepEqual(
    without(line, 0, 0, () => false),
    [line],
  );
  assert.deepEqual(
    without(line, 0, 0, () => true),
    [],
  );
});

test("a fence has no holes, however near or far one asks", () => {
  const b = barrier(),
    [ax, ay, bx, by] = [-514.3, -640, -507.3, -652.55];
  b.add(
    [
      [ax, ay],
      [bx, by],
    ],
    1,
  );
  for (const room of [0.2, 0.6, 1.5, 3, 6, 20])
    for (let k = 0; k <= 60; k += 1) {
      const x = ax + ((bx - ax) * k) / 60,
        y = ay + ((by - ay) * k) / 60;
      assert.ok(
        b.posts(x, y, room).some((p) => Math.hypot(p.x - x, p.y - y) < 0.01),
        `open at ${x}, ${y} from ${room}`,
      );
    }
});
test("a fence is as high as it is drawn, so feet above it pass", () => {
  const b = barrier();
  b.add(
    [
      [0, 0],
      [30, 0],
    ],
    1,
  );
  const [p] = b.posts(15, 0.2, 1);
  assert.equal(p.tall, 1);
  assert.deepEqual([overPost(p, 0), overPost(p, 0.5), overPost(p, 1.05)], [false, false, true]);
});

test("a loaded fence panel blocks to its drawn height along the slope", () => {
  const walls = barrier(),
    part = panels([0, 180, 7, 0, 0, 240, 0], 0, 0, ["fence_board"])[0];
  let visible = true;
  walls.addPanel(
    part,
    (x) => 70 + x,
    { lowest: -0.35, highest: 1.8 },
    () => visible,
  );
  const near = () => walls.posts(1.2, 0, 0.2);
  const [hit] = near();
  assert.ok(hit.span);
  assert.ok(Math.abs(hit.span.top - (71.2 + 1.8 * 1.8)) < 1e-8);
  assert.ok(Math.abs(hit.span.bottom - (71.2 - 0.35 * 1.8)) < 1e-8);
  visible = false;
  assert.deepEqual(near(), []);
});
