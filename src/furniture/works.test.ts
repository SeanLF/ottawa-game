import assert from "node:assert/strict";
import test from "node:test";
import { hatches } from "../city/shops.ts";
import { standing } from "./pieces.ts";
import type { Kind } from "../design/item-kind.ts";
import type { Row } from "./stock.ts";
import { forms, onWork, withWorks, works } from "./works.ts";

const generic: Kind = {
    name: "art",
    city: 0,
    see: 260,
    near: 45,
    looks: [{ parts: [["art_loop"]] }],
    solid: [[0, 0, 0.62]],
  },
  bench: Kind = { ...generic, name: "bench", looks: [{ parts: [["bench_back"]] }] };
const rows: Record<string, Row[]> = {
    "1,5": [
      [0, 178.53, 756.95, 0.526, 3253, null, 1, "Ottawa Sign"],
      [1, 178, 757, 0, 1],
      [0, 163.18, 820.24, 0, 1],
    ],
  },
  made = withWorks({ kinds: [generic, bench], rows }),
  sign = works.findIndex((w) => w.name === "Ottawa Sign");
const { parts, stands } = standing(
  made.kinds ?? [],
  (made.rows?.["1,5"] ?? []).filter(([kind]) => kind === 2 + sign),
);
test("no made-up ring stands anywhere in the city, and what is no artwork stays", () => {
  assert.deepEqual(
    (made.rows?.["1,5"] ?? []).filter(([kind]) => kind < 2),
    [rows["1,5"][1]],
  );
  assert.equal(rows["1,5"].length, 3);
});
test("seen from the market they spell OTTAWA from left to right", () => {
  const right = [-Math.sin(0.566), Math.cos(0.566)],
    along = (p: { x: number; y: number }) => p.x * right[0] + p.y * right[1];
  assert.equal(
    [...parts]
      .sort((a, b) => along(a) - along(b))
      .map((p) => p.shape.at(-1))
      .join(""),
    "ottawa",
  );
});
test("they stand on the ground, 2.4 m high, and no two touch", () => {
  const shapes = forms(),
    ends = works[sign].parts.map(([name, , side = 0]) => {
      const g = shapes.get(String(name))?.near;
      g?.computeBoundingBox();
      const b = g?.boundingBox;
      assert.ok(b && Math.abs(b.min.y) < 1e-6 && Math.abs(b.max.y - 2.4) < 1e-6, String(name));
      return [Number(side) + b.min.x, Number(side) + b.max.x];
    });
  ends.slice(1).forEach(([from], k) => {
    assert.ok(from - ends[k][1] > 0.1, `${k}: ${from - ends[k][1]}`);
  });
});
test("somebody fits between the two Ts and beside each of them", () => {
  const sides = works[sign].solid.map(([, side, r]) => [side - r, side + r]).sort((a, b) => a[0] - b[0]),
    gaps = sides
      .slice(1)
      .map(([from], k) => from - sides[k][1])
      .filter((g) => g > 0.6);
  assert.ok(gaps.length >= 3, gaps.join());
  assert.equal(stands.length, works[sign].solid.length);
});
test("every plate finds its shape, and every shape is drawn from near and from far", () => {
  const shapes = forms();
  for (const { looks } of made.kinds?.slice(2) ?? [])
    for (const [name] of looks[0].parts) assert.ok(shapes.get(name)?.near.index && shapes.get(name)?.far.index, name);
  for (const [name, { near, far }] of shapes)
    for (const g of [near, far]) {
      const all = g.getAttribute("position").array;
      assert.ok(all.length > 0 && all.every(Number.isFinite), name);
      assert.ok((g.index?.count ?? 0) / 3 < 9000, `${name} ${(g.index?.count ?? 0) / 3}`);
    }
});
test("nothing but the front on the wall floats: every work reaches the ground", () => {
  const shapes = forms();
  for (const { name, parts: own } of works)
    if (own.length) {
      const low = Math.min(
        ...own.map(([shape, , , up = 0]) => {
          const g = shapes.get(shape)?.near;
          g?.computeBoundingBox();
          return Number(up) + (g?.boundingBox?.min.y ?? 0);
        }),
      );
      assert.ok(name === "Tin House" ? low > 3 : low <= 0.02, `${name} ${low}`);
    }
});
test("each work names its source, and a work with a maker says so on its plate", () => {
  for (const { name, from, credit, parts: own } of works) {
    assert.match(from, /OpenStreetMap|https?:/, name);
    assert.ok(own.length || credit, name);
    if (credit) assert.ok(credit.lines.length > 1, name);
  }
});
test("nobody walks through a wall of a work, and a plate stands beside it and not in it", () => {
  for (const w of works)
    if (w.credit) {
      const [out, side] = w.credit.at;
      for (const [o, s, r] of w.solid) assert.ok(Math.hypot(out - o, side - s) > r + 0.12, w.name);
    }
});
test("the tree that is the totem pole itself and the one before the Tin House are gone, and the next trees stay", () => {
  assert.equal(onWork(296.5, 678.5), true);
  assert.equal(onWork(305.1, 676.6), false);
  assert.deepEqual([onWork(95.3, 874.7), onWork(103.7, 891)], [true, false]);
  assert.match(works.find((w) => w.name.includes("Totem"))?.credit?.lines[1] ?? "", /Mowatt.*Stephens.*Gitxsan/);
});
test("a hut stands behind its hatch, and no bench of the city data stands in it", () => {
  for (const [ax, ay, bx, by, , , name] of hatches) {
    const hut = works.find((w) => w.name === name),
      mid = [(ax + bx) / 2, (ay + by) / 2];
    assert.ok(hut?.walls, name);
    assert.ok(Math.hypot(mid[0] - hut.at[0], mid[1] - hut.at[1]) < 0.05, name);
    assert.ok(
      Math.hypot(
        Math.cos(hut.face) - (by - ay) / Math.hypot(bx - ax, by - ay),
        Math.sin(hut.face) + (bx - ax) / Math.hypot(bx - ax, by - ay),
      ) < 0.05,
      name,
    );
    const inside: Row = [0, hut.at[0] - Math.cos(hut.face) * 2, hut.at[1] - Math.sin(hut.face) * 2, 0, 1],
      before: Row = [0, hut.at[0] + Math.cos(hut.face) * 2, hut.at[1] + Math.sin(hut.face) * 2, 0, 1];
    assert.deepEqual(
      withWorks({ kinds: [bench], rows: { "9,9": [inside, before] } }).rows?.["9,9"] ?? [],
      [before],
      name,
    );
  }
});
test("figures of a group on a slope each stand on their own ground, at the places written down, and are walked round there", () => {
  const five = works.find((w) => w.apart);
  assert.ok(five);
  const {
      at: [x, y],
      face,
      parts: own,
      solid,
    } = five,
    there = (out: number, side: number) =>
      [x + Math.cos(face) * out - Math.sin(face) * side, y + Math.sin(face) * out + Math.cos(face) * side]
        .map((v) => v.toFixed(2))
        .join();
  const all = withWorks<{ kinds?: Kind[]; rows?: Record<string, Row[]> }>({ kinds: [], rows: {} }),
    group = Object.values(all.rows ?? {})
      .flat()
      .filter(([kind]) => all.kinds?.[kind].looks[0].parts.some(([shape]) => own.some(([mine]) => mine === shape))),
    laid = standing(all.kinds ?? [], group);
  assert.deepEqual(
    laid.parts.map((p) => [p.foot ?? [p.x, p.y]].map(([a, b]) => `${a.toFixed(2)},${b.toFixed(2)}`).join()).sort(),
    own.map(([, out = 0, side = 0]) => there(out, side)).sort(),
  );
  assert.deepEqual(
    laid.stands.map((s) => `${s.x.toFixed(2)},${s.y.toFixed(2)}`).sort(),
    solid.map(([out, side]) => there(out, side)).sort(),
  );
});
