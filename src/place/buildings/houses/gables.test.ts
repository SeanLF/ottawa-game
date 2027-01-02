import assert from "node:assert/strict";
import { test } from "node:test";
import { between, type Gable, gables, gablesOn, type Slope } from "./gables.ts";
import raw from "./house-kinds.json" with { type: "json" };
import { kindTable } from "./house-schema.ts";
import { dyed, sink } from "./mesh-builder.ts";

const kinds = kindTable.parse(raw),
  ALONG: Slope = { from: 0, to: 13, low: 6, pitch: 0.9, far: 4.5 },
  HIP: Slope = { ...ALONG, from: 4.5, to: 8.5 },
  SHAPES = ["gable", "gambrel"] as const,
  frame = { ax: 0, ay: 0, dx: 1, dy: 0, base: 0, long: 13, top: 6 },
  set = (shape: (typeof SHAPES)[number]) => ({ ...kinds.gables[shape], at: [0.17, 0.83], wide: 0.34 }),
  halfAt = ({ line, at }: Gable, v: number): number => {
    const n = line.findIndex((p, k) => k > 0 && p[1] >= v),
      [a, b] = [line[n - 1], line[n]];
    return at - (a[0] + ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]));
  };

test("a gable stays under the ridge, within the front and apart from the next, and its windows lie inside it", () => {
  for (const shape of SHAPES)
    for (const [slope, long] of [
      [ALONG, 13],
      [HIP, 13],
      [{ ...ALONG, to: 7 }, 7],
      [{ ...HIP, from: 2, to: 2.2 }, 4.2],
    ] as const) {
      const all = gablesOn([0, long], slope, set(shape));
      assert.equal(all.length, long > 8 ? 2 : 1, shape);
      if (all[1]) assert.ok(all[0].at + all[0].half < all[1].at - all[1].half);
      for (const g of all) {
        assert.ok(g.at - g.half >= 0 && g.at + g.half <= long);
        assert.ok(g.high < slope.far * slope.pitch, `${shape} is ${g.high} m high`);
        if (long === 13) assert.equal(g.hipped, slope === HIP);
        for (const { u0, u1, v0, v1 } of g.holes) {
          const spring = v1 - (u1 - u0) / 2;
          assert.ok(v0 > slope.low && v1 < slope.low + g.high, shape);
          assert.ok(Math.max(g.at - u0, u1 - g.at) < halfAt(g, spring), `${shape}: a window leaves the gable`);
        }
      }
    }
});
test("a narrow front has one gable in its middle, a porch wide one and a low roof none, and a dormer stands clear of those that are there", () => {
  assert.deepEqual(
    gablesOn([0, 6], ALONG, set("gable")).map((g) => g.at),
    [3],
  );
  assert.deepEqual(gablesOn([0, 3], ALONG, set("gable")), []);
  assert.deepEqual(gablesOn([0, 13], { ...ALONG, far: 1 }, set("gambrel")), []);
  const all = gablesOn([0, 13], ALONG, set("gambrel")),
    free = between(ALONG, all);
  assert.ok(free && free.from > all[0].at + all[0].half && free.to < all[1].at - all[1].half);
  assert.deepEqual(between(ALONG, []), ALONG);
});
test("a gable runs back until it meets the roof, and from far it has the same outline", () => {
  const all = gablesOn([0, 13], ALONG, set("gambrel")),
    of = (bare: boolean) => {
      const s = sink(),
        tone = dyed("#444444", "metal");
      gables(s, frame, all, { tone, wall: tone, trim: tone, seed: 1, bare });
      const { at } = s.solid;
      return Array.from({ length: at.length / 3 }, (_, k) => [at[k * 3], at[k * 3 + 1], at[k * 3 + 2]]);
    },
    [near, far] = [of(false), of(true)],
    top = (l: number[][]) => Math.max(...l.map((p) => p[1]));
  for (const l of [near, far]) {
    const deepest = Math.min(...l.map((p) => p[2]));
    assert.ok(Math.abs(6 - deepest * ALONG.pitch - top(l)) < 1e-6, "the ridge of the gable ends on the slope");
  }
  assert.equal(top(near), top(far));
  assert.ok(far.length < near.length / 3);
});
test("the kinds with gables on their front name the house that shows them", () => {
  const shown = kinds.kinds.filter((k) => k.roof.gables);
  assert.equal(shown.length, 2);
  for (const k of shown)
    assert.ok(
      k.source.some((s) => s.startsWith("Wikimedia Commons")),
      k.id,
    );
});
