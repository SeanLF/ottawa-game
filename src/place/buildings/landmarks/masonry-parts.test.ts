import assert from "node:assert/strict";
import test from "node:test";
import { columns, rowOfLook } from "../../rendering/facade-table.ts";
import { buttresses, greatWindow, portico, standing, stands, tower } from "./masonry-parts.ts";
import { sheet } from "./mesh-sheet.ts";
import styles from "./styles.json" with { type: "json" };

const kit = {
  look: "hall:0",
  plain: "masonry:0",
  belfry: "belfry:0",
  trim: [0.5, 0.5, 0.45],
  tone: [0.3, 0.3, 0.25],
  roof: ["slate", [0.1, 0.1, 0.12]],
  dome: [0.2, 0.35, 0.28],
  church: true,
};
const TOPS = [
  "pyramid",
  "hip",
  "cone",
  "chateau",
  "mansard",
  "spire",
  "tin-spire",
  "crenel",
  "flat",
  "lantern-glass",
  "dome",
  "onion",
];
const points = ({ heap }: ReturnType<typeof sheet>) =>
  Array.from({ length: heap.solid.at.length / 3 }, (_, k) => [
    heap.solid.at[k * 3],
    -heap.solid.at[k * 3 + 2],
    heap.solid.at[k * 3 + 1],
  ]);

test("every kind of tower top reaches its height, near and far, and the foot goes into the ground", () => {
  for (const top of TOPS)
    for (const detail of [true, false]) {
      const s = sheet(0, 0),
        t = { at: [3, 5], size: 8, turn: 31, sides: 4, eaves: 20, rise: 12, top };
      tower(s, t, kit, detail);
      const p = points(s),
        z = p.map((q) => q[2]);
      assert.ok(z.every(Number.isFinite), top);
      assert.ok(Math.min(...z) <= -3.9, `${top} foot`);
      assert.deepEqual(
        stands({ old: { towers: [t], porticos: [] }, parts: [] }, s.heap.solid, [0, 0]).towers,
        [1, 1],
        `${top} ${detail}`,
      );
      assert.ok(Math.max(...z) < 20 + 12 + 4, `${top} is too high`);
      assert.ok(
        p.every(([x, y]) => Math.hypot(x - 3, y - 5) < 8),
        `${top} is too wide`,
      );
    }
});
const turned = ({ at, up, index }: ReturnType<typeof sheet>["heap"]["solid"]) => {
  let bad = 0;
  for (let k = 0; k < index.length; k += 3) {
    const [a, b, c] = [0, 1, 2].map((q) => [0, 1, 2].map((e) => at[index[k + q] * 3 + e])),
      u = b.map((v, q) => v - a[q]),
      w = c.map((v, q) => v - a[q]),
      n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (
      Math.hypot(...n) > 1e-6 &&
      n[0] * up[index[k] * 3] + n[1] * up[index[k] * 3 + 1] + n[2] * up[index[k] * 3 + 2] <= 0
    )
      bad += 1;
  }
  return bad;
};
test("no face of a tower or a portico is wound against its normal", () => {
  for (const top of TOPS) {
    const s = sheet(0, 0);
    tower(s, { at: [0, 0], size: 8, turn: 20, sides: 8, eaves: 20, rise: 12, top }, kit, true);
    assert.equal(turned(s.heap.solid), 0, top);
  }
  const s = sheet(0, 0);
  portico(
    s,
    { at: [0, 0], face: 31, wide: 16, columns: 6, high: 11, pediment: true, square: false, ground: 0 },
    kit,
    true,
  );
  assert.equal(turned(s.heap.solid), 0, "portico");
});
test("a portico has all its columns, before the wall and above the ground", () => {
  for (const columns of [2, 4, 6, 8]) {
    const s = sheet(0, 0),
      p = {
        at: [0, 0] as [number, number],
        face: 0,
        wide: 16,
        columns,
        high: 11,
        pediment: true,
        square: false,
        ground: 0.2,
      };
    portico(s, p, kit, true);
    const all = points(s),
      shafts = new Set(
        all
          .filter(([x, , z]) => x > 0.5 && z > 1.4 && z < 1.7)
          .map(([, y]) => Math.round((y + 8) / (16 / columns) - 0.5)),
      );
    assert.equal(shafts.size, columns);
    assert.ok(Math.max(...all.map((q) => q[2])) > 11, "no gable");
    assert.deepEqual(stands({ old: { towers: [], porticos: [p] }, parts: [] }, s.heap.solid, [0, 0]).porticos, [1, 1]);
  }
});
test("piers stand on level walls only", () => {
  const wall = (z: number) => ({ a: [0, 0, 9], b: [20, 0, z], down: [0, 0], n: [0, -1] }),
    made = (z: number) => {
      const s = sheet(0, 0);
      buttresses(s, wall(z), { look: "hall:0", plain: "masonry:0", tone: kit.tone, trim: kit.trim });
      return s.heap.solid.index.length;
    };
  assert.ok(made(9) > 0);
  assert.equal(made(14), 0);
});
test("every style has tones, a material and a roof", () => {
  for (const [name, s] of Object.entries(styles)) {
    assert.ok(s.paint.length > 0 && s.tiles.length > 0, name);
    assert.ok([0, 1, 2, 3].includes(s.made), name);
    assert.ok(["slate", "copper", "metal", "flat", "grass"].includes(s.roof), name);
  }
});
test("the great window stays inside its gable and above its door, and is left out where it has no room", () => {
  for (const round of [true, false]) {
    const s = sheet(0, 0),
      g = { at: [0, 0] as [number, number], n: [1, 0] as [number, number], half: 7, high: 10, peak: 20, low: 5 };
    assert.equal(greatWindow(s, g, { trim: kit.trim, round }, true), true);
    for (const [x, y, z] of points(s)) {
      assert.ok(x > 0 && x < 0.3);
      assert.ok(z > 4.5);
      assert.ok(z < 20 - (Math.abs(y) * 10) / 7, `${y} ${z} is outside the gable`);
    }
    assert.equal(turned(s.heap.solid), 0);
    assert.equal(greatWindow(sheet(0, 0), { ...g, low: 14 }, { trim: kit.trim, round }, true), false);
  }
});

test("no pier crosses a window of its own wall, whatever the width of the wall", () => {
  let seen = 0;
  for (const [name, style] of Object.entries(styles)) {
    if (!(style as { pilasters?: boolean }).pilasters) continue;
    const look = `${style.look}:${style.made + (style.round ? 4 : 0)}`,
      row = rowOfLook(look);
    assert.ok(row, name);
    for (let long = 5; long <= 60; long += 0.7) {
      const open = columns(long, row),
        piers = standing(long, look, 0.8);
      for (const [u, w] of piers)
        for (const [a, b] of open) {
          seen += 1;
          assert.ok(u + w <= a || u >= b, `${name} ${long}: pier ${u}..${u + w}, window ${a}..${b}`);
        }
    }
  }
  assert.ok(seen > 1000);
});
