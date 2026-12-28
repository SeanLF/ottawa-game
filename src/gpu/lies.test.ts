import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import lies from "./lies.json" with { type: "json" };

test("a plough takes the snow off what people drive and walk on, never off a lawn or a thing", () => {
  assert.deepEqual(
    Object.entries(lies)
      .filter(([, { swept }]) => swept)
      .map(([name]) => name),
    ["road", "lane", "walk"],
  );
  assert.ok(lies.road.snow < lies.walk.snow && lies.walk.snow < lies.lawn.snow);
});
test("only the weather reads the ploughed streets: a surface names what it is in lies.json", () => {
  for (const file of ["ground", "skins", "lanes", "dress", "deck"])
    assert.ok(!/cleared\(/.test(readFileSync(new URL(`./${file}.ts`, import.meta.url), "utf8")), file);
});
