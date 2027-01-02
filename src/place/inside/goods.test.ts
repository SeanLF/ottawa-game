import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Put } from "./furnish.ts";
import table from "./goods.json" with { type: "json" };
import { goodsOf, rows } from "./goods.ts";

const sizes: Record<string, number[]> = table.sizes,
  furniture: Record<string, number[]> = table.furniture,
  piece = (on: string, seed = 0): Put => {
    const size = furniture[on];
    return { id: on, x: 12.3, y: -4.5, z: 2, turn: 0.7 + seed, r: 0.5, w: size[0], d: size[2] };
  },
  corners = (p: { x: number; y: number; w: number; d: number; turn: number }): [number, number][] => {
    const c = Math.cos(p.turn + Math.PI / 2),
      s = Math.sin(p.turn + Math.PI / 2);
    return [
      [-p.w / 2, -p.d / 2],
      [p.w / 2, -p.d / 2],
      [p.w / 2, p.d / 2],
      [-p.w / 2, p.d / 2],
    ].map(([lx, lz]) => [p.x + lx * c + lz * s, p.y + lx * s - lz * c]);
  };
describe("goods", () => {
  it("gives the same goods for the same seed and furniture", () => {
    for (const row of rows)
      for (const seed of [1, 7, 99]) {
        const f = piece(row.on, seed);
        assert.deepEqual(goodsOf(f, row, seed), goodsOf(f, row, seed));
      }
  });
  it("keeps every good on the furniture and never over its edge", () => {
    for (const row of rows)
      for (const seed of [0, 1, 2, 3, 5, 8]) {
        const f = piece(row.on, seed),
          c = Math.cos(f.turn + Math.PI / 2),
          s = Math.sin(f.turn + Math.PI / 2);
        for (const g of goodsOf(f, row, seed)) {
          assert.ok(goodsOf(f, row, seed).length > 0);
          const own = { ...g, w: sizes[g.id][0], d: sizes[g.id][2] };
          assert.equal(own.w, g.w);
          for (const [wx, wy] of corners(own)) {
            const dx = wx - f.x,
              dy = wy - f.y,
              lx = dx * c + dy * s,
              lz = dx * s - dy * c;
            assert.ok(Math.abs(lx) <= f.w / 2 + 1e-5, `${row.on} ${g.id} hangs over x`);
            assert.ok(Math.abs(lz) <= f.d / 2 + 1e-5, `${row.on} ${g.id} hangs over z`);
          }
        }
      }
  });
  it("stands goods on the top height of the furniture", () => {
    const f: Put = { id: "bench", x: 3, y: 4, z: 2, turn: 0.4, r: 0.5, w: 1.8, d: 0.5 },
      row = {
        on: "bench",
        kinds: ["*"],
        goods: ["cushion"],
        spots: [[0, 0, 0.46, 0]],
        tints: ["#8b5a44"],
      };
    const [g] = goodsOf(f, row, 5);
    assert.equal(g.z, f.z + 0.46);
    assert.equal(g.x, f.x);
    assert.equal(g.y, f.y);
    assert.deepEqual(g.tint, [139 / 255, 90 / 255, 68 / 255]);
  });
  it("has a known size for every good in the table", () => {
    for (const row of rows) for (const id of row.goods) assert.ok(sizes[id], `${id} has no size`);
  });
});
