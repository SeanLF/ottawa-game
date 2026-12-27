import assert from "node:assert/strict";
import { test } from "node:test";
import { clumps } from "./clumps.ts";
import rules from "./garden.json" with { type: "json" };
import { bankAt, bankOf } from "./shore.ts";
import type { Node } from "./sweep.ts";

const node: Node = { x: 0, y: 0, ox: 0, oy: 1, top: 64.5, level: 63.75, s: 0 };
test("the bank climbs from under the water to the edge without a drop", () => {
  const z = Array.from({ length: 56 }, (_, k) => bankAt(node, -5 + k * 0.1));
  assert.ok(z[0] < node.level && Math.abs(bankAt(node, -0.4) - (node.top - 0.04)) < 1e-9);
  for (let k = 1; k < z.length; k += 1) assert.ok(z[k] >= z[k - 1] - 1e-9, `drops at ${-5 + k * 0.1}`);
});
test("every plant row stands on the bank, flowers above the water", () => {
  const [first, last] = [bankOf()[0].a[0], bankOf()[bankOf().length - 1].b[0]];
  for (const r of rules.rows) assert.ok(r.off > first && r.off < last);
  for (const r of rules.rows)
    for (const [kind] of r.mix) {
      const deep = node.level - bankAt(node, r.off);
      if (kind === "shrub" || kind === "mound") assert.ok(deep < -0.1, `${kind} under water`);
    }
});
const dice = (x: number, y: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
test("reeds stand in the water in loose clumps with open water between, never in a row", () => {
  const nodes: Node[] = Array.from({ length: 25 }, (_, k) => ({ ...node, x: k * 2.5, s: k * 2.5 })),
    all = clumps(nodes, () => 1, dice),
    reeds = all.filter((p) => p.kind === "reed");
  assert.ok(reeds.length > 60 && reeds.length > all.length * 0.7);
  for (const p of reeds) {
    const deep = node.level - p.z - 0.06;
    assert.ok(deep > -0.35 && deep < 0.85, `reed at ${deep}`);
  }
  const off = reeds.map((p) => p.y),
    mean = off.reduce((a, v) => a + v, 0) / off.length,
    spread = Math.sqrt(off.reduce((a, v) => a + (v - mean) ** 2, 0) / off.length),
    xs = reeds.map((p) => p.x).sort((a, b) => a - b);
  assert.ok(spread > 0.35, `spread ${spread}`);
  assert.ok(
    xs.some((x, k) => k > 0 && x - xs[k - 1] > 0.9),
    "no open water",
  );
});
