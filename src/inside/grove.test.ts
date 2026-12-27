import assert from "node:assert/strict";
import { test } from "node:test";
import { boxOf, brook, grove, KERB, WATER } from "./grove.ts";
import type { Plan, Segment } from "./plan.ts";

const CITY = process.env.CITY ?? "http://127.0.0.1:8318",
  plan = await fetch(`${CITY}/indoor`).then(
    (r) => r.json() as Promise<Plan>,
    () => null,
  ),
  skip = plan ? false : "the data server is away";
const far = ([ax, ay, bx, by]: Segment, x: number, y: number) => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};

test("the box around an opening follows its longer side", () => {
  const b = boxOf([
    [0, 0],
    [10, 10],
    [7, 13],
    [-3, 3],
  ]);
  assert.ok(Math.abs(b.long - Math.hypot(10, 10)) < 1e-6 && Math.abs(b.span - Math.hypot(3, 3)) < 1e-6);
  assert.ok(Math.abs(Math.abs(b.along[0]) - Math.SQRT1_2) < 1e-6 && Math.hypot(b.mid[0] - 3.5, b.mid[1] - 6.5) < 1e-6);
});
test("large trees and the stream leave 1.4 m to walk past, on every floor", { skip }, () => {
  const p = plan as Plan,
    trees = grove(p),
    half = WATER + KERB;
  assert.ok(trees.length >= 6, `${trees.length} trees`);
  let long = 0;
  for (const s of p.stories) {
    const hard = [...s.walls, ...s.rails, ...s.rooms.flatMap((r) => r.front)],
      steps = p.ramps.filter((r) => r.levels.includes(s.level)).map((r): Segment => [...r.low, ...r.high]),
      water = brook(s, p, trees);
    for (const t of trees.filter((t) => t.z === s.floor))
      for (const w of [...hard, ...steps]) assert.ok(far(w, t.x, t.y) - t.r > 1.4, `tree at ${t.x},${t.y}`);
    for (const r of water)
      for (const [k, [x, y]] of r.line.entries()) {
        if (k) long += Math.hypot(x - r.line[k - 1][0], y - r.line[k - 1][1]);
        for (const w of [...hard, ...steps]) assert.ok(far(w, x, y) - half > 1.4, `water at ${x},${y}`);
        for (const t of trees) if (t.z === s.floor) assert.ok(Math.hypot(t.x - x, t.y - y) - t.r - half > 1.3);
      }
  }
  assert.ok(long > 60, `${Math.round(long)} m of water`);
});
