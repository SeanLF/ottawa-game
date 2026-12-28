import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import modelsRaw from "./models.json" with { type: "json" };
import { placedModels } from "./models.ts";
import {
  blockPosts,
  dressed,
  here,
  levelAt,
  modelSpan,
  postsFor,
  postKey,
  postsOf,
  type Row,
  spread,
  unfold,
} from "./rows.ts";

const read = (name: string) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8")),
  roofs = unfold(read("./roofs.json")),
  rows: Row[] = [...read("./rows.json"), ...roofs],
  models = placedModels.parse(modelsRaw);

test("every row has its own id, a known model and a sound place", () => {
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  for (const r of rows) {
    assert.ok(models[r.model], `${r.id}: no model ${r.model}`);
    assert.ok(
      [r.x, r.y, r.turn, ...spread(r.size)].every(Number.isFinite) && spread(r.size).every((v) => v > 0.05 && v < 20),
      r.id,
    );
    assert.ok(["today", "solarpunk", "both"].includes(r.world), r.id);
  }
});
test("a roof garden has a way in, and nothing stands in a glasshouse", () => {
  const gardens = Map.groupBy(roofs, (r) => r.id.slice(0, r.id.lastIndexOf("-"))),
    big = [...gardens.values()].filter((l) => l.length > 25);
  assert.ok(gardens.size > 150);
  assert.ok(big.filter((l) => l.some((r) => r.model === "stair_house")).length > big.length * 0.8);
  for (const list of gardens.values())
    for (const g of list.filter((r) => r.model === "glasshouse"))
      for (const r of list) {
        const dx = r.x - g.x,
          dy = r.y - g.y,
          out = Math.abs(dx * Math.cos(g.turn) + dy * Math.sin(g.turn)),
          along = Math.abs(dy * Math.cos(g.turn) - dx * Math.sin(g.turn));
        assert.ok(r === g || r.model === "roof_path" || out > 2 || along > 4, `${r.id} ${r.model} stands in ${g.id}`);
      }
});
test("the Centennial Flame stands on the axis of the Peace Tower", () => {
  const [flame] = rows.filter((r) => r.model === "flame"),
    tower = { x: -224, y: 459 },
    away = Math.hypot(flame.x - tower.x, flame.y - tower.y),
    axis = [Math.cos(flame.turn), Math.sin(flame.turn)],
    side = Math.abs((flame.x - tower.x) * axis[1] - (flame.y - tower.y) * axis[0]);
  assert.ok(side < 1.5, `${side.toFixed(1)} m off the axis`);
  assert.ok(away > 120 && away < 160, `${away.toFixed(0)} m away`);
});
test("nobody walks through the wall on Wellington Street, and the gates are open", () => {
  const posts = rows
      .filter((r) => r.model.startsWith("hill_") && here(r, false))
      .flatMap((r) => postsOf(r, models[r.model])),
    shut = (x: number, y: number) => posts.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + 0.32);
  for (const r of rows.filter((q) => q.model.startsWith("hill_wall")))
    for (let u = -2.2; u <= 2.2; u += 0.1)
      assert.ok(
        shut(
          r.x - Math.sin(r.turn) * u * spread(r.size)[0] * 0.75,
          r.y + Math.cos(r.turn) * u * spread(r.size)[0] * 0.75,
        ),
        `a hole in ${r.id} at ${u.toFixed(1)}`,
      );
  const [a, b] = rows.filter((r) => r.model === "hill_gate_great"),
    open = Array.from({ length: 21 }, (_, k) => (k + 0.5) / 21).filter(
      (t) => !shut(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t),
    );
  assert.ok((open.length / 21) * Math.hypot(b.x - a.x, b.y - a.y) > 4, "the great gate is shut");
});
test("a thing is finest near you and gone far away", () => {
  assert.equal(levelAt(3, 1), "close");
  assert.equal(levelAt(60, 1), "near");
  assert.equal(levelAt(200, 1), "far");
  assert.equal(levelAt(2000, 9), null);
});
test("the lighted gate stops walkers at its feet and leaves the passage open", () => {
  const row: Row = { id: "gate", model: "lit_gate", x: 10, y: 20, turn: Math.PI / 2, size: [2, 1, 0.5], world: "both" },
    posts = postsOf(row, models[row.model]);
  assert.equal(posts.length, 10);
  assert.deepEqual(
    posts.map(({ x, y, r }) => [x, y, r].map((v) => Number(v.toFixed(2)))),
    [18.5, 19.25, 20, 20.75, 21.5].flatMap((y) => [
      [14, y, 0.6],
      [6, y, 0.6],
    ]),
  );
});

const gate: Row = { id: "gate", model: "lit_gate", x: 10, y: 20, turn: Math.PI / 2, size: [2, 1.5, 4], world: "both" },
  gateModel = models.lit_gate;
test("a placed row blocks from its own data before its shape is loaded", () => {
  const posts = blockPosts({ row: gate, model: gateModel, base: 40, bounds: null });
  assert.deepEqual(
    posts.map(({ span }) => span),
    postsOf(gate, gateModel).map(() => ({ bottom: 40, top: 41.5 })),
  );
});
test("a placed row far away still blocks from its own data", () => {
  const row = { ...gate, x: 900, y: 900 },
    state = { row, model: gateModel, base: 40, bounds: null },
    far = postsFor(null, postKey(row, "lit_gate", null, null, 40), state);
  assert.equal(far.posts.length, postsOf(row, gateModel).length);
  assert.deepEqual(far.posts[0].span, { bottom: 40, top: 41.5 });
});
test("a loaded shape blocks with the span of what is drawn", () => {
  const [post] = blockPosts({ row: gate, model: gateModel, base: 40, bounds: { min: { y: -0.5 }, max: { y: 2 } } });
  assert.deepEqual(post.span, { bottom: 39.25, top: 43 });
});
test("a row away in this season has no posts", () => {
  assert.deepEqual(blockPosts({ row: gate, model: null, base: 40, bounds: null }), []);
});
test("posts stay the same objects until shape, level or season changes", () => {
  const state = { row: gate, model: gateModel, base: 40, bounds: null },
    key = postKey(gate, "lit_gate", "close", null, 40),
    first = postsFor(null, key, state),
    second = postsFor(first, key, state);
  assert.equal(second, first);
  assert.equal(second.posts[0], first.posts[0]);
  assert.notEqual(postKey(gate, "lit_gate", "near", null, 40), key);
  assert.notEqual(postKey(gate, "table_shade", "close", null, 40), key);
  const close = { min: { y: 0 }, max: { y: 1 }, shape: "lit_gate-close" },
    near = { min: { y: 0 }, max: { y: 1 }, shape: "lit_gate-near" },
    nearKey = postKey(gate, "lit_gate", "near", near, 40),
    nearState = { ...state, bounds: near };
  assert.notEqual(nearKey, postKey(gate, "lit_gate", "near", close, 40));
  assert.notEqual(nearKey, postKey(gate, "lit_gate", "near", { min: { y: 0 }, max: { y: 2 } }, 40));
  const changed = postsFor(first, nearKey, nearState);
  assert.notEqual(changed, first);
  assert.notEqual(changed.posts[0], first.posts[0]);
  assert.deepEqual(changed.posts[0].span, { bottom: 40, top: 41.5 });
});

test("a placed model's solid uses its drawn base and vertical scale", () => {
  assert.deepEqual(modelSpan([2, 0.5, 4], 81, { min: { y: -0.2 }, max: { y: 3 } }), {
    bottom: 80.9,
    top: 82.5,
  });
});
const wears = (month: number, snow: number) =>
  rows.map((r) => ({ row: r, as: dressed(r, models[r.model], month, snow) }));
test("no open flowers, corn or parasols stand in deep snow, and every winter piece exists", () => {
  for (const month of [12, 1, 2])
    for (const { row, as } of wears(month, 1)) {
      assert.ok(
        ![
          "stall_blooms",
          "stall_corn",
          "bay_blooms",
          "bay_corn",
          "table_shade",
          "asters",
          "sunflowers",
          "honour_flowers",
        ].includes(as ?? ""),
        `${row.id} shows ${as} in month ${month}`,
      );
      assert.ok(as === null || models[as], `${row.id}: no model ${as}`);
    }
});
test("half the tables are put away in deep winter, always the same ones, and all are back in spring", () => {
  const tables = (month: number) =>
      wears(month, 1)
        .filter(({ row }) => row.model === "table_shade")
        .map(({ as }) => as),
    away = tables(1).filter((as) => as === null).length / tables(1).length;
  assert.ok(Math.abs(away - 0.5) < 0.06, `${away}`);
  assert.deepEqual(tables(1), tables(2));
  assert.ok(tables(3).every((as) => as === "table_shade"));
});
test("in summer everything is as its row says, and a bench has a cushion of snow only when much lies", () => {
  for (const { row, as } of wears(7, 0)) assert.equal(as, row.model);
  const [bench] = rows.filter((r) => r.model === "bench_rib");
  assert.deepEqual(
    [0, 0.6, 1].map((snow) => dressed(bench, models.bench_rib, 1, snow)),
    ["bench_rib", "bench_rib", "bench_snow"],
  );
});
