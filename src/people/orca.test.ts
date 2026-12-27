import assert from "node:assert/strict";
import { test } from "node:test";
import { orca } from "./orca.ts";

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  wx: number;
  wy: number;
}
const DT = 1 / 30,
  ROOM = 0.55,
  one = orca();
const run = (
  all: Body[],
  seconds: number,
  stones: { x: number; y: number; r: number }[] = [],
  each: (all: Body[]) => void = () => {},
): Body[] => {
  for (let t = 0; t < seconds; t += DT) {
    const next = all.map((p) => {
      one.begin(p.x, p.y, p.vx, p.vy);
      for (const q of stones) one.near(q.x, q.y, 0, 0, q.r + 0.25, 1, 1, true);
      for (const o of all) if (o !== p) one.near(o.x, o.y, o.vx, o.vy, ROOM, 0.5, 2);
      const { x, y } = one.solve(p.wx, p.wy, 1.5);
      return [x, y];
    });
    all.forEach((p, k) => {
      [p.vx, p.vy] = next[k];
      p.x += p.vx * DT;
      p.y += p.vy * DT;
    });
    each(all);
  }
  return all;
};
const who = (x: number, y: number, wx: number, wy: number): Body => ({ x, y, vx: wx, vy: wy, wx, wy });
test("alone he gets exactly what he wants, but no more than he can", () => {
  one.begin(0, 0, 0, 0);
  assert.deepEqual({ ...one.solve(1, 0.5, 2) }, { x: 1, y: 0.5 });
  one.begin(0, 0, 0, 0);
  assert.ok(Math.abs(Math.hypot(one.solve(3, 4, 1.5).x, one.solve(3, 4, 1.5).y) - 1.5) < 1e-9);
});
test("two who meet pass each other and never touch", () => {
  const [a, b] = run([who(0, 0, 1.2, 0), who(8, 0.05, -1.2, 0)], 8, [], ([p, q]) =>
    assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > ROOM * 0.95),
  );
  assert.ok(a.x > 8 && b.x < 0);
});
test("twelve who cross a square from all sides come through without touching", () => {
  let least = 9;
  const all = Array.from({ length: 12 }, (_, k) => {
    const a = (k / 12) * Math.PI * 2 + (k % 3) * 0.05;
    return who(Math.cos(a) * 7, Math.sin(a) * 7, -Math.cos(a) * 1.2, -Math.sin(a) * 1.2);
  });
  const from = all.map(({ x, y }) => ({ x, y }));
  run(all, 25, [], (now) => {
    for (const p of now) for (const q of now) if (p !== q) least = Math.min(least, Math.hypot(p.x - q.x, p.y - q.y));
  });
  assert.ok(least > ROOM * 0.85, least.toFixed(2));
  all.forEach((p, k) => assert.ok(p.x * from[k].x + p.y * from[k].y < 0));
});
test("before a wall of circles he comes to a stand and does not get into it, whoever pushes from behind", () => {
  const wall = Array.from({ length: 9 }, (_, k) => ({ x: 4, y: (k - 4) * 1.2, r: 0.8 }));
  for (const p of run(
    [who(0, 0, 1.2, 0), who(-1, 0.1, 1.2, 0), who(-2, -0.1, 1.2, 0), who(-1.5, 0.7, 1.2, 0)],
    12,
    wall,
  )) {
    assert.ok(p.x < 3.4, p.x.toFixed(2));
    assert.ok(Math.hypot(p.vx, p.vy) < 0.25);
  }
});
