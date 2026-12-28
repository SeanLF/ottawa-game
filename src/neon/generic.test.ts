import assert from "node:assert/strict";
import { test } from "node:test";
import towers from "./towers.json" with { type: "json" };
import { facadeOf } from "./facade.ts";
import { type Form, formOf, rowOf, type Structure, structureOf, type Tier, tiersOf } from "./generic.ts";
import type { Tower } from "./stack.ts";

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
const sampleTiers = (f: Form): Tier[] => [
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
const inTier = (q: Tier, at: readonly number[]): boolean => {
  const c = Math.cos(q.turn),
    s = Math.sin(q.turn),
    dx = at[0] - q.x,
    dy = -at[2] - q.y,
    u = dx * c + dy * s,
    v = dy * c - dx * s;
  return Math.abs(u) <= q.w / 2 + 1.0001 && Math.abs(v) <= q.d / 2 + 1.0001;
};
const inOutline = (tiers: readonly Tier[], at: readonly number[]): boolean => tiers.some((q) => inTier(q, at));
const check = (f: Form, tiers: readonly Tier[], row: Structure, name: string): void => {
  const built = structureOf(f, tiers, row),
    tris = built.solid.index.length / 3 + built.glass.index.length / 3;
  assert.ok(tris > 0 && tris <= 1500, `${name}: ${tris}`);
  for (const heap of [built.solid, built.glass])
    for (let n = 0; n < heap.at.length; n += 3) {
      const at = heap.at.slice(n, n + 3);
      assert.ok(inOutline(tiers, at), `${name}: ${at}`);
    }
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
          tiers = sampleTiers(f),
          row = rowOf(f.height, Math.min(f.w, f.d), f.seed);
        check(f, tiers, row, `${height} ${width} ${k}`);
      }
});
test("every tower carries its structure within its own outline plus one metre and under 1500 triangles", () => {
  for (const t of towers as Tower[]) {
    const f = formOf(t),
      tiers = tiersOf(t, f),
      row = rowOf(f.height, Math.min(f.w, f.d), f.seed);
    check(f, tiers, row, `${t}`);
  }
});
test("a row with an awning and no shutters still draws an awning", () => {
  const f = form(120, 30, 5),
    tiers = sampleTiers(f),
    plain: Structure = { podium: 4, shutters: 0, awning: false, ribs: 0, pipes: 0, units: 0, balconies: 0, roof: [] };
  assert.ok(
    structureOf(f, tiers, { ...plain, awning: true }).solid.index.length >
      structureOf(f, tiers, plain).solid.index.length,
  );
});
test("a near facade casts and receives shadow", () => {
  const mesh = facadeOf((towers as Tower[])[0]);
  assert.ok(mesh);
  assert.equal(mesh.castShadow, true);
  assert.equal(mesh.receiveShadow, true);
});
