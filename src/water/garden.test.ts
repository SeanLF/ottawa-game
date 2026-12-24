import assert from "node:assert/strict";
import { test } from "node:test";
import rules from "./garden.json" with { type: "json" };
import { bankAt, bankOf } from "./shore.ts";
import type { Node } from "./sweep.ts";

const node: Node = { x: 0, y: 0, ox: 0, oy: 1, top: 64.5, level: 63.75, s: 0 };
test("the bank climbs from under the water to the edge without a drop", () => {
  const z = Array.from({ length: 56 }, (_, k) => bankAt(node, -5 + k * 0.1));
  assert.ok(z[0] < node.level && Math.abs(bankAt(node, -0.4) - (node.top - 0.04)) < 1e-9);
  for (let k = 1; k < z.length; k += 1) assert.ok(z[k] >= z[k - 1] - 1e-9, `drops at ${-5 + k * 0.1}`);
});
test("every plant row stands on the bank: reeds in the water, flowers above it", () => {
  const [first, last] = [bankOf()[0].a[0], bankOf()[bankOf().length - 1].b[0]];
  for (const r of rules.rows) assert.ok(r.off > first && r.off < last);
  for (const r of rules.rows) for (const [kind] of r.mix) { const deep = node.level - bankAt(node, r.off); if (kind === "reed") assert.ok(deep > -0.1 && deep < 0.8, `reed at ${deep}`); if (kind === "shrub" || kind === "mound") assert.ok(deep < -0.1, `${kind} under water`); }
});
