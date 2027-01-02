import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import lies from "./lies.json" with { type: "json" };
import table from "./surfaces.json" with { type: "json" };
import { lieOf, surface } from "./surfaces.ts";

const base = { rough: 0.5, weather: "none" };
test("a surface row needs a weather kind, and metal is 0 or 1 unless a why says why", () => {
  assert.ok(surface.safeParse(base).success);
  for (const bad of [
    { rough: 0.5 },
    { rough: 0.5, rain: false },
    { rough: 0.5, snow: "none" },
    { ...base, weather: "moon" },
    { ...base, extra: 1 },
    { ...base, rough: 2 },
    { ...base, metal: 0.5 },
  ])
    assert.equal(surface.safeParse(bad).success, false, JSON.stringify(bad));
  assert.ok(surface.safeParse({ ...base, metal: 0 }).success);
  assert.ok(surface.safeParse({ ...base, metal: 1 }).success);
  assert.ok(surface.safeParse({ ...base, metal: 0.5, why: "worn" }).success);
});
test("every surface row is used and every look exists", () => {
  const files = globSync("src/**/*.{ts,tsx}", { exclude: ["src/**/*.test.ts"] }),
    used = new Set<string>();
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    if (!text.includes("drawing/shader-nodes/surface-material")) continue;
    for (const [, look] of text.matchAll(/\blook:\s*["']([\w-]+)["']/g)) used.add(look);
  }
  assert.deepEqual(
    Object.keys(table).filter((row) => !used.has(row)),
    [],
  );
  assert.deepEqual(
    [...used].filter((look) => !(look in table)),
    [],
  );
});
test("every lie row is used, and a plough takes the snow off what people drive and walk on", () => {
  const files = globSync("src/**/*.{ts,tsx}", { exclude: ["src/**/*.test.ts"] }),
    named = new Set(Object.values(table).map((row) => row.weather));
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const [, name] of text.matchAll(/\b(?:lieOf|snowCover|frostCover|plantCover)\(\s*["']([\w-]+)["']/g))
      named.add(name);
    if (!/weather-shader\.ts|contracts\/surfaces\.ts/.test(text)) continue;
    for (const [, expr] of text.matchAll(/\bas:\s*([^,\n}]+)/g))
      for (const [, name] of expr.matchAll(/["']([\w-]+)["']/g)) named.add(name);
  }
  assert.deepEqual(
    Object.keys(lies).filter((name) => !named.has(name)),
    [],
  );
  assert.deepEqual(
    [...named].filter((name) => !(name in lies)),
    [],
  );
  assert.deepEqual(
    Object.entries(lies)
      .filter(([, { swept }]) => swept)
      .map(([name]) => name),
    ["road", "lane", "walk"],
  );
  assert.ok(lieOf("road").snow < lieOf("walk").snow && lieOf("walk").snow < lieOf("lawn").snow);
  assert.equal(lieOf("thing").wet, "pools");
  assert.equal(lieOf("road").wet, "rings");
  assert.equal(lieOf("walk").wet, "rings");
});
test("only the weather reads the ploughed streets: a surface names what it is in lies", () => {
  for (const file of ["ground", "city-materials", "lanes", "material-assignment", "deck"])
    assert.ok(
      !/cleared\(/.test(readFileSync(new URL(`../../place/rendering/${file}.ts`, import.meta.url), "utf8")),
      file,
    );
});
