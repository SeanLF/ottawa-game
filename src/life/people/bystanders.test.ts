import assert from "node:assert/strict";
import { test } from "node:test";
import { bygone, cast, type Danger, type Deed, type Does, dangerOf, table, temperOf, wants } from "./bystanders.ts";
import { thinks } from "./update-throttle.ts";

const crowdOf = (n: number, seed: number) => Array.from({ length: n }, (_, k) => ({ own: seed * 31.7 + k * 7.31 })),
  RUNS = 200;
const count = (n: number, deed: Deed, danger: Danger): Record<string, number>[] =>
  Array.from({ length: RUNS }, (_, s) => {
    const many: Record<string, number> = {};
    for (const d of cast(crowdOf(n, s), deed, danger, s)) many[d] = (many[d] ?? 0) + 1;
    return many;
  });
const mean = (rows: Record<string, number>[], ...of: Does[]): number =>
  rows.reduce((sum, r) => sum + of.reduce((k, d) => k + (r[d] ?? 0), 0), 0) / rows.length;

test("after an accident with a bicycle two help, one scolds and nobody flees", () => {
  for (const n of [4, 8, 15, 30])
    for (const r of count(n, "accident", "bicycle")) {
      assert.equal(r.kneels, 2, `${n}`);
      assert.equal(r.scolds, 1, `${n}`);
      assert.equal((r.flees ?? 0) + (r.freezes ?? 0) + (r.hides ?? 0), 0);
    }
});
test("from a gun most flee, some freeze and almost nobody is brave", () => {
  const rows = count(20, "attack", "gun");
  assert.ok(mean(rows, "flees") > 10, `${mean(rows, "flees")}`);
  assert.ok(mean(rows, "freezes") > 1);
  assert.ok(mean(rows, "blocks", "scolds") < 1);
  for (const r of rows) assert.equal(r.holds ?? 0, 0);
});
test("nobody takes hold of him when he has a gun, a car or a plane", () => {
  for (const danger of ["gun", "car", "plane"] as const)
    for (const deed of ["accident", "attack"] as const)
      for (let own = 0; own < 300; own += 1.3) assert.notEqual(wants("brave", deed, danger, own, own * 3), "holds");
});
test("never more than so many do the same, also when others came before", () => {
  for (const danger of Object.keys(table.far) as Danger[])
    for (const deed of ["accident", "attack"] as const)
      for (const r of count(60, deed, danger))
        for (const [d, n] of Object.entries(r)) assert.ok(n <= table.most[d as Does], `${deed} ${danger} ${d} ${n}`);
  const had = { kneels: 2, scolds: 1 } as const,
    more = cast(crowdOf(20, 5), "accident", "bicycle", 5, had);
  assert.ok(!more.includes("kneels") && !more.includes("scolds"));
});
test("a person keeps his temper, and all four are about", () => {
  const all = new Set(crowdOf(200, 1).map((p) => temperOf(p.own)));
  assert.equal(all.size, 4);
  assert.equal(temperOf(12.3), temperOf(12.3));
});
test("a ride counts as what it is, and nobody films in the 1890s", () => {
  assert.equal(dangerOf("bike"), "bicycle");
  assert.equal(dangerOf("truck"), "car");
  assert.equal(bygone("films"), "looks");
  assert.equal(bygone("kneels"), "kneels");
});
test("near him everybody thinks in every frame, far away in every third, companions together", () => {
  for (let f = 0; f < 9; f++) {
    assert.ok(thinks(10, f, 4.2, false));
    assert.ok(thinks(200, f, 4.2, true));
  }
  for (const own of [0.3, 1.9, 77.5])
    assert.equal(Array.from({ length: 9 }, (_, f) => thinks(200, f, own, false)).filter(Boolean).length, 3);
});
