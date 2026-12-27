import assert from "node:assert/strict";
import { test } from "node:test";
import { type Edges, clearOf } from "../core/room.ts";
import rules from "./rules.json" with { type: "json" };
import found from "./steps.json" with { type: "json" };
import { laid, type Row, type Spot, under } from "./tread.ts";

const rows = found.rows as Row[],
  EYES = 1.7,
  STRIDE = 0.08;
/** Walks from place to place as the player does: a step up of 0.35 m at most, held off by the walls. Gives where he ends. */
const walk = (list: readonly Row[], ground: number, places: readonly Spot[]): [x: number, y: number, z: number] => {
  const steps = list.map(laid),
    walls: Edges[] = steps.map(({ edges }) => ({ edges })),
    floor = (x: number, y: number): number => Math.max(ground, ...steps.map((s) => s.top(x, y) ?? ground));
  let [x, y] = places[0],
    z = floor(x, y);
  for (const [tx, ty] of places.slice(1))
    for (let n = 0; n < 600 && Math.hypot(tx - x, ty - y) > STRIDE; n += 1) {
      const far = Math.hypot(tx - x, ty - y),
        a = x + ((tx - x) / far) * STRIDE,
        b = y + ((ty - y) / far) * STRIDE;
      if (floor(a, b) - z > rules.step) break;
      [x, y] = clearOf(walls, a, b, floor(a, b) + EYES, 0.42);
      z = floor(x, y);
    }
  return [x, y, z];
};
const hall = rows.filter((r) => r.file === "tabaret"),
  turned = (u: number, v: number): Spot => {
    const t = Math.PI / 6;
    return [828.64 + u * Math.cos(t) - v * Math.sin(t), 432.86 + u * Math.sin(t) + v * Math.cos(t)];
  },
  LOW = 69.85;

test("he walks up all three stairs of Tabaret Hall to its doors", () => {
  assert.equal(hall.length, 3);
  for (const path of [
    [turned(9, -1), turned(2, -1), turned(-1.6, -1.6)],
    [turned(-8, -52.2), turned(-14.5, -52.2), turned(-15.9, -49)],
    [turned(-24, 50.3), turned(-17, 50.3), turned(-15.8, 47.2)],
  ]) {
    const [x, y, z] = walk(hall, LOW, path),
      [tx, ty] = path[path.length - 1];
    assert.ok(z > LOW + 2.7 && Math.hypot(x - tx, y - ty) < 0.8, `${path[0]}: ${[x, y, z].map((v) => v.toFixed(2))}`);
  }
});
test("the stone wall beside the stairs stops him, where he once went through it", () => {
  const [x, y, z] = walk(hall, LOW, [turned(-14, -56), turned(-14, -51)]);
  assert.ok(z < LOW + 0.2 && Math.hypot(x - turned(-14, -53.5)[0], y - turned(-14, -53.5)[1]) < 1.2, `${[x, y, z]}`);
});
test("every stair climbs in steps a person can take, from its lowest tread to its highest", () => {
  assert.ok(rows.length >= 20 && new Set(rows.map((r) => r.file)).size >= 14);
  for (const row of rows) {
    const cells = new Map<string, number>(),
      at = (a: number, b: number): string => `${a},${b}`;
    for (const [a, b, w, h, z] of row.treads)
      for (let i = a; i < a + w; i += 1)
        for (let j = b; j < b + h; j += 1) {
          assert.ok(!cells.has(at(i, j)), `${row.name}: two floors in one cell`);
          cells.set(at(i, j), z);
        }
    const low = [...cells].reduce((p, q) => (q[1] < p[1] ? q : p))[0],
      seen = new Set([low]),
      todo = [low];
    for (const key of todo) {
      const [a, b] = key.split(",").map(Number),
        z = cells.get(key) ?? 0;
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const next = at(a + i, b + j),
          w = cells.get(next);
        if (w !== undefined && !seen.has(next) && Math.abs(w - z) <= rules.step + 0.01) {
          seen.add(next);
          todo.push(next);
        }
      }
    }
    assert.ok(seen.size > cells.size * 0.95, `${row.name}: ${seen.size} of ${cells.size}`);
    assert.ok(row.up >= rules.least.up && row.walls.length, row.name);
  }
});
test("an outline gives way only when the steps lie in it", () => {
  const s = laid(hall[0]),
    [x, y] = s.middle,
    box = (h: number): Spot[] => [
      [x - h, y - h],
      [x + h, y - h],
      [x + h, y + h],
      [x - h, y + h],
    ];
  assert.ok(under(s, box(1)));
  assert.ok(!under(s, box(60)));
});
