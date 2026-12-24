import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { here, levelAt, type Model, postsOf, type Row, spread } from "./rows.ts";

const read = (name: string) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8")), rows: Row[] = read("./rows.json"), models: Record<string, Model> = read("./models.json");

test("every row has its own id, a known model and a sound place", () => {
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  for (const r of rows) {
    assert.ok(models[r.model], `${r.id}: no model ${r.model}`);
    assert.ok([r.x, r.y, r.turn, ...spread(r.size)].every(Number.isFinite) && spread(r.size).every((v) => v > 0.05 && v < 20), r.id);
    assert.ok(["today", "solarpunk", "both"].includes(r.world), r.id);
  }
});
test("the Centennial Flame stands on the axis of the Peace Tower", () => {
  const [flame] = rows.filter((r) => r.model === "flame"), tower = { x: -224, y: 459 }, away = Math.hypot(flame.x - tower.x, flame.y - tower.y), axis = [Math.sin(flame.turn), -Math.cos(flame.turn)], side = Math.abs((flame.x - tower.x) * axis[1] - (flame.y - tower.y) * axis[0]);
  assert.ok(side < 1.5, `${side.toFixed(1)} m off the axis`);
  assert.ok(away > 120 && away < 160, `${away.toFixed(0)} m away`);
});
test("nobody walks through the wall on Wellington Street, and the gates are open", () => {
  const posts = rows.filter((r) => r.model.startsWith("hill_") && here(r, false)).flatMap((r) => postsOf(r, models[r.model])), shut = (x: number, y: number) => posts.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + 0.32);
  for (const r of rows.filter((q) => q.model.startsWith("hill_wall"))) for (let u = -2.2; u <= 2.2; u += 0.1) assert.ok(shut(r.x + Math.cos(r.turn) * u * spread(r.size)[0] * 0.75, r.y + Math.sin(r.turn) * u * spread(r.size)[0] * 0.75), `a hole in ${r.id} at ${u.toFixed(1)}`);
  const [a, b] = rows.filter((r) => r.model === "hill_gate_great"), open = Array.from({ length: 21 }, (_, k) => (k + 0.5) / 21).filter((t) => !shut(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t));
  assert.ok((open.length / 21) * Math.hypot(b.x - a.x, b.y - a.y) > 4, "the great gate is shut");
});
test("a thing is finest near you and gone far away", () => {
  assert.equal(levelAt(3, 1), "close");
  assert.equal(levelAt(60, 1), "near");
  assert.equal(levelAt(200, 1), "far");
  assert.equal(levelAt(2000, 9), null);
});
