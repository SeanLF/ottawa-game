import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { modern } from "../../../base/city-styles/city.ts";
import { catalogue, clear, type Ground } from "./rules.ts";

const ground: Ground = { solid: () => false, height: () => 10, wet: () => null, track: () => false, posts: () => [] },
  kerb = () => ({ off: 5, dx: 1, dy: 0, nx: 0, ny: 1 });
test("flags stand on clear ground, never on a wall, tree, bike lane or road", () => {
  assert.equal(clear(0, 0, ground, kerb), 10);
  for (const changed of [
    { solid: () => true },
    { wet: () => 10 },
    { track: () => true },
    { height: () => null },
    { posts: () => [{ x: 0, y: 0, r: 1 }] },
  ])
    assert.equal(clear(0, 0, { ...ground, ...changed }, kerb), null);
  assert.equal(
    clear(0, 0, ground, () => ({ ...kerb(), off: 2 })),
    null,
  );
  assert.equal(
    clear(0, 0, ground, () => null),
    10,
  );
});
test("national flags disappear in the 1890s and solarpunk", () => {
  assert.deepEqual(
    (["today", "cyberpunk", "old", "solarpunk"] as const).map((s) => modern(s)),
    [true, true, false, false],
  );
});
test("embassies with a building or grounds of their own fly a flag, offices on one floor do not", () => {
  const data = catalogue.parse(JSON.parse(readFileSync(new URL("embassies.json", import.meta.url), "utf8")));
  assert.ok(data.included.some((e) => e.country === "gr"));
  assert.ok(data.included.some((e) => e.country === "us"));
  assert.ok(data.excluded.some((e) => e.name.includes("Finland") && e.reason.includes("suite")));
  for (const country of ["fr", "cn", "br", "ru", "ch"])
    assert.ok(
      data.included.some((e) => e.country === country),
      country,
    );
});
test("the pole stays beside the embassy on the street side", async () => {
  const { firstClear, spotsOf } = await import("./rules.ts");
  const e = {
    name: "Test embassy",
    country: "gr",
    x: 0,
    y: 0,
    own: 1,
    ring: [
      [-5, -5],
      [5, -5],
      [5, 5],
      [-5, 5],
      [-5, -5],
    ] as [number, number][],
    source: "https://www.openstreetmap.org/way/1",
    decision: "building tags",
  };
  const land = { ...ground, solid: (x: number, y: number) => Math.abs(x) <= 5 && Math.abs(y) <= 5 };
  const spots = spotsOf(e, (_x, y) => ({ ...kerb(), off: 15 - y, nx: 0, ny: 1 })),
    p = firstClear(spots, land);
  assert.ok(p);
  assert.ok(p.y > 5);
  assert.ok(p.y <= 10);
  assert.equal(firstClear(spots, { ...ground, solid: () => true }), null);
  assert.ok(
    firstClear(
      spotsOf(e, () => null),
      land,
    ),
    "far from a road it stands beside the building",
  );
});
test("the clear place nearest to the road wins, and places behind it are not looked at", async () => {
  const { firstClear } = await import("./rules.ts"),
    spots = Array.from({ length: 40 }, (_, k) => ({ x: k * 10, y: 0, off: k }));
  let looked = 0;
  const land = {
    ...ground,
    height: () => {
      looked += 1;
      return 10;
    },
    solid: (x: number) => x < 15,
  };
  assert.deepEqual(firstClear(spots, land), { x: 20, y: 0, z: 10 });
  assert.ok(looked <= 15, `${looked} heights`);
});
test("security bollards leave the road and obstacles clear", async () => {
  const { guarded, placed } = await import("./rules.ts");
  const row = { start: [0, 0], stride: [3, 0], count: 5, setback: 3.5 };
  const near = (_x: number, y: number) => ({ ...kerb(), off: 10 - y, nx: 0, ny: 1 });
  const { posts: laid } = placed([], row, near),
    posts = guarded(laid, ground);
  assert.equal(posts.length, 5);
  assert.ok(posts.every((p) => p.y === 6.5));
  assert.equal(guarded(laid, { ...ground, track: () => true }).length, 0);
  assert.equal(placed([], row, () => ({ ...kerb(), off: 2 })).posts.length, 0);
});
test("one embassy drawn twice on the map flies one flag", () => {
  const { included } = catalogue.parse(JSON.parse(readFileSync(new URL("embassies.json", import.meta.url), "utf8")));
  for (const [k, e] of included.entries())
    assert.ok(
      !included.slice(0, k).some((o) => o.country === e.country && Math.hypot(o.x - e.x, o.y - e.y) < 60),
      e.name,
    );
});
