import assert from "node:assert/strict";
import { test } from "node:test";
import { keptIn, type Reading, wrongIn } from "./memory-read.ts";

const at = (step: string, page: number, graphics = 300, drawn = 2210, shaded = 900): Reading => ({
    step,
    page,
    graphics,
    textures: 200,
    shapes: 100,
    drawn,
    shaded,
  }),
  limits = {
    most: { page: 1000, textures: 250, shapes: 150, drawn: 2400, shaded: 1000 },
    growth: { page: 20, graphics: 10 },
  };

test("the last clean-up of each heap says what the page keeps", () => {
  const kept = new Map<string, number>();
  keptIn(kept, "[GC<0x1114>: START M 1024kb => FullCollection, => 2048kb, p=1.2ms");
  keptIn(kept, "[GC<0x1114>: START M 1024kb => FullCollection, => 1024kb, p=1.2ms");
  keptIn(kept, "something else");
  assert.deepEqual([...kept], [["0x1114", 1]]);
});
test("a page over its limit is named with its step", () => {
  assert.deepEqual(wrongIn([at("open", 1001)], limits), ["open: page 1001 MB, allowed 1000"]);
});
test("a pass over its limit is named with its step", () => {
  assert.deepEqual(wrongIn([at("open", 500, 300, 2755, 1200)], limits), [
    "open: drawn 2,755 thousand triangles, allowed 2400",
    "open: shaded 1,200 thousand triangles, allowed 1000",
  ]);
});
test("a pass at its limit passes", () => {
  assert.deepEqual(wrongIn([at("open", 500, 300, 2400, 1000)], limits), []);
});
test("the same step repeated may not keep growing, while different steps may differ", () => {
  assert.deepEqual(wrongIn([at("open", 500), at("menu 1", 600), at("menu 2", 615)], limits), []);
  assert.deepEqual(wrongIn([at("menu 1", 600), at("menu 4", 640, 311)], limits), [
    "menu 4: page grew 40 MB since menu 1, allowed 20",
    "menu 4: graphics grew 11 MB since menu 1, allowed 10",
  ]);
});
