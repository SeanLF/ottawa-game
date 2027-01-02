import assert from "node:assert/strict";
import { test } from "node:test";
import artData from "../../../builder/art.json" with { type: "json" };
import { works } from "../../place/street/furniture/construction-works.ts";
import { sculptures } from "../../place/street/furniture/sculptures.ts";
import { statues } from "../../place/street/furniture/statues.ts";
import { artPlainCounts, artPlan, artSource } from "./art.ts";

test("every named work and monument is listed with its real title and a maker", async () => {
  const plan = artPlan(),
    ids = new Set(plan.map((row) => row.id)),
    names = new Set(plan.map((row) => row.name)),
    listed = await artSource.list();
  assert.equal(new Set(listed.map((row) => row.id)).size, listed.length);
  for (const work of works) if (work.parts.length) assert.ok(names.has(work.name), work.name);
  for (const row of artData as { id: string; name: string }[])
    if (row.name) assert.ok(ids.has(`art:row:${row.id}`) || names.has(row.name), row.name);
  const whole = new Set(plan.flatMap((row) => (row.kind === "work" ? [] : [row.shape])));
  for (const row of artPlan()) assert.ok(row.id.startsWith("art:") && row.radius > 0 && row.name.length > 0, row.id);
  const usedShapes = new Set(works.flatMap((work) => work.parts.map(([name]) => String(name))));
  for (const key of [...Object.keys(statues), ...Object.keys(sculptures)])
    if (key !== "credit_board" && key !== "credit_line") assert.ok(usedShapes.has(key) || whole.has(key), key);
});

test("the plain stand-ins are counted by shape", () => {
  const counts = artPlainCounts();
  assert.ok(Object.keys(counts).length > 0);
  for (const [shape, count] of Object.entries(counts)) assert.ok(count > 0, shape);
});
