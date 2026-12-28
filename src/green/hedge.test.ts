import assert from "node:assert/strict";
import { test } from "node:test";
import { cardCount, coreCount, hedge, hedges } from "./hedge.ts";

const tris = (g: ReturnType<typeof hedge>) => (g.index?.count ?? 0) / 3;
test("the three hedge rows are cedar, box and planter and each gives its own shape", () => {
  assert.deepEqual(hedges.map((r) => r.kind).sort(), ["box", "cedar", "planter"]);
  const shapes = hedges.map((r) => hedge(r).getAttribute("position").array.join());
  assert.equal(new Set(shapes).size, 3);
  for (const r of hedges) {
    const near = hedge(r),
      far = hedge(r, true);
    assert.ok(tris(near) < 1800, `${r.kind} near ${tris(near)}`);
    assert.ok(tris(far) < 200, `${r.kind} far ${tris(far)}`);
    assert.ok(cardCount(far) < cardCount(near), `${r.kind} far cards`);
    assert.equal(coreCount(near), coreCount(far));
  }
});
test("every leaf card stays within the hedge outline plus one leaf", () => {
  for (const row of hedges) {
    for (const far of [false, true]) {
      const g = hedge(row, far),
        at = g.getAttribute("position"),
        part = g.getAttribute("part");
      for (let k = 0; k < at.count; k += 1) {
        if (part.getX(k) !== 1) continue;
        const x = at.getX(k),
          y = at.getY(k),
          z = at.getZ(k);
        assert.ok(x >= -0.5 - row.leaf && x <= 0.5 + row.leaf, `${row.kind} x ${x}`);
        assert.ok(y >= -row.leaf && y <= 1 + row.leaf, `${row.kind} y ${y}`);
        assert.ok(z >= -0.5 - row.leaf && z <= 0.5 + row.leaf, `${row.kind} z ${z}`);
      }
    }
  }
});
test("more density gives more cards, and density is used at both distances", () => {
  const row = hedges[0];
  for (const far of [false, true]) {
    const one = cardCount(hedge({ ...row, density: 40 }, far)),
      two = cardCount(hedge({ ...row, density: 80 }, far));
    assert.equal(two, one * 2);
  }
});
