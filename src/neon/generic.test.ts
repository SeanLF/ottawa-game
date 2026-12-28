import assert from "node:assert/strict";
import { test } from "node:test";
import towers from "./towers.json" with { type: "json" };
import { type Form, rowOf, structureOf, type Tier } from "./generic.ts";
import { stackOf, type Tower } from "./stack.ts";

const form = (height = 180, width = 40, seed = 7): Form => ({
  x: 12,
  y: -8,
  turn: 0.4,
  w: width,
  d: width * 0.7,
  base: 70,
  height,
  seed,
});
const tiersOf = (f: Form): Tier[] => [
  { x: f.x, y: f.y, z: f.base, turn: f.turn, w: f.w, d: f.d, h: f.height * 0.55, seed: f.seed },
  {
    x: f.x,
    y: f.y,
    z: f.base + f.height * 0.55,
    turn: f.turn,
    w: f.w * 0.72,
    d: f.d * 0.72,
    h: f.height * 0.45,
    seed: f.seed + 1,
  },
];
const inside = (f: Form, at: readonly number[]): boolean => {
  const dx = at[0] - f.x,
    dy = -at[2] - f.y,
    c = Math.cos(f.turn),
    s = Math.sin(f.turn),
    u = dx * c + dy * s,
    v = dy * c - dx * s;
  return Math.abs(u) <= f.w / 2 + 1.0001 && Math.abs(v) <= f.d / 2 + 1.0001;
};
test("the rule gives the same row for the same height, width and seed", () => {
  for (let k = 0; k < 50; k += 1) assert.deepEqual(rowOf(180 + k, 30 + k, k * 13.7), rowOf(180 + k, 30 + k, k * 13.7));
});
test("the rule gives different rows over 50 seeds", () => {
  const seen = new Set<string>();
  for (let k = 0; k < 50; k += 1) seen.add(JSON.stringify(rowOf(190, 44, 1000 + k)));
  assert.ok(seen.size >= 4, `only ${seen.size} rows`);
});
test("the height and width take part in the rule", () => {
  const rows = new Set<string>();
  for (let k = 0; k < 40; k += 1) rows.add(JSON.stringify(rowOf(40 + k * 5, 12 + k, 91)));
  assert.ok(rows.size >= 3, `only ${rows.size} rows`);
});
test("all structure pieces stay inside the building outline plus one metre and under 1500 triangles", () => {
  for (const height of [16, 45, 120, 220, 340])
    for (const width of [14, 32, 68])
      for (let k = 0; k < 8; k += 1) {
        const f = form(height, width, 500 + k * 3.1),
          row = rowOf(f.height, Math.min(f.w, f.d), f.seed),
          built = structureOf(f, tiersOf(f), row),
          tris = built.solid.index.length / 3 + built.glass.index.length / 3;
        assert.ok(tris > 0 && tris <= 1500, `${height} ${width} ${k}: ${tris}`);
        for (let n = 0; n < built.solid.at.length; n += 3) {
          const at = built.solid.at.slice(n, n + 3);
          assert.ok(inside(f, at), `${height} ${width} ${k}: ${at}`);
        }
      }
});
test("every tower carries its structure within its own outline plus one metre and under 1500 triangles", () => {
  for (const t of (towers as Tower[]).slice(0, 60)) {
    const [x, y, turn, w, d, foot, street, high] = t,
      f: Form = { x, y, turn, w, d, base: foot, height: street + high - foot, seed: t[0] + t[1] },
      tiers = stackOf(t)
        .filter((p) => p.w >= 8 && p.d >= 8 && p.h >= 6)
        .map((p): Tier => ({ x: p.x, y: p.y, z: p.z, turn: p.turn, w: p.w, d: p.d, h: p.h, seed: p.seed })),
      row = rowOf(f.height, Math.min(w, d), f.seed),
      built = structureOf(f, tiers.length ? tiers : [{ ...f, z: f.base, h: f.height, seed: f.seed }], row),
      tris = built.solid.index.length / 3 + built.glass.index.length / 3;
    assert.ok(tris > 0 && tris <= 1500, `${t}: ${tris}`);
    const c = Math.cos(turn),
      s = Math.sin(turn),
      used = tiers.length ? tiers : [{ ...f, z: f.base, h: f.height, seed: f.seed }],
      u1 = Math.max(...used.map((q) => Math.abs((q.x - x) * c + (q.y - y) * s) + q.w / 2)),
      v1 = Math.max(...used.map((q) => Math.abs((q.y - y) * c - (q.x - x) * s) + q.d / 2));
    for (let n = 0; n < built.solid.at.length; n += 3) {
      const at = built.solid.at.slice(n, n + 3),
        dx = at[0] - x,
        dy = -at[2] - y,
        u = dx * c + dy * s,
        v = dy * c - dx * s;
      assert.ok(Math.abs(u) <= u1 + 1.0001 && Math.abs(v) <= v1 + 1.0001, `${t}: ${at}`);
    }
  }
});
