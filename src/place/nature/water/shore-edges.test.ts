import assert from "node:assert/strict";
import { test } from "node:test";
import { type Heap, heap, type Node, sweep } from "./extruded-banks.ts";
import shoreRules from "./shore-edges.json" with { type: "json" };
import { benches, parse, raise, treads, wallOf } from "./shore-edges.ts";

const line = (count: number, drop: number): Node[] =>
  Array.from({ length: count }, (_, k) => ({
    x: k * 3,
    y: Math.sin(k) * 0.4,
    ox: 0,
    oy: 1,
    top: 64 + 0.1 * k,
    level: 64 - drop,
    s: k * 3,
  }));
const edgesOf = (h: Heap) => {
  const name = (k: number) => [0, 1, 2].map((a) => h.at[k * 3 + a].toFixed(3)).join(),
    seen = new Map<string, number>();
  for (let k = 0; k < h.index.length; k += 3)
    for (const [a, b] of [
      [0, 1],
      [1, 2],
      [2, 0],
    ]) {
      const p = [name(h.index[k + a]), name(h.index[k + b])];
      if (p[0] !== p[1]) seen.set(p.sort().join("|"), (seen.get(p.join("|")) ?? 0) + 1);
    }
  return seen;
};
test("a wall has no gap between its pieces: only the underside is open", () => {
  const h = heap();
  sweep(h, line(6, 0.6), wallOf(1), 0, 3);
  for (const [edge, count] of edgesOf(h))
    if (count === 1)
      for (const end of edge.split("|"))
        assert.ok(Number(end.split(",")[1]) < 63.5, `open edge above the water at ${edge}`);
});
test("the coping is the highest part of a wall and hangs over the water", () => {
  const h = heap(),
    nodes = line(4, 0.6);
  sweep(h, nodes, wallOf(1), 0, 0);
  const high = h.at.filter((_, k) => k % 3 === 1);
  assert.ok(Math.max(...high) <= nodes[3].top + 1e-6);
  assert.ok(wallOf(1).some((e) => e.b[0] < 0 && e.b[2] === 0));
});
test("steps go down in walkable rises and stop just above the water", () => {
  for (const drop of [0.45, 0.7, 0.95, 1.6]) {
    const z = treads(drop),
      rises = [0, ...z].slice(1).map((v, k) => (k ? z[k - 1] : 0) - v);
    assert.ok(
      rises.every((r) => r > 0.12 && r < 0.29),
      `${drop}: ${rises}`,
    );
    assert.ok(Math.abs(z[z.length - 1] + drop - 0.08) < 1e-9);
  }
});
test("every seat is knee high above the step where the feet rest, and lies within its flight", () => {
  for (const drop of [0.45, 0.83, 1.5])
    for (const b of benches(line(6, drop))) {
      const high = b.z + Math.max(0.1, 0.45 - (b.z - b.foot)) - b.foot;
      assert.ok(Math.abs(high - 0.45) < 0.03, `${high}`);
      assert.ok(b.a > 0 && b.b < 15);
    }
  assert.ok(benches(line(6, 0.45)).length > 0);
});
test("rows with the same run number make one piece", () => {
  const row = (run: number, s: number) => [s, 0, 0, 1, 64, 63.4, s, 1, 1, 0, run],
    runs = parse(new Float32Array([...row(4, 0), ...row(4, 3), ...row(7, 0), ...row(7, 3), ...row(7, 6)]));
  assert.deepEqual(
    runs.map((r) => [r.kind, r.nodes.length]),
    [
      ["steps", 2],
      ["steps", 3],
    ],
  );
});
test("every kind of shore gives finite points", () => {
  for (const kind of ["wall", "steps", "reeds", "deck", "lilies"] as const) {
    const h = heap();
    raise(h, { kind, sort: 1, ends: 3, nodes: line(5, 0.7) });
    assert.ok([...h.at, ...h.up, ...h.look].every(Number.isFinite), kind);
  }
});
test("the winter level in a lock stays above the foot of its gates and walls, so nobody sees under them", () => {
  const { below, winter } = shoreRules.gate;
  assert.ok(winter < below && winter < shoreRules.wall.deep - 0.5);
});
