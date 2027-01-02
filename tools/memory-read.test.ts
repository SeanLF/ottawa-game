import assert from "node:assert/strict";
import { test } from "node:test";
import { keptIn, type Reading, shapesOf, wrongIn } from "./memory-read.ts";

const at = (step: string, page: number, graphics = 300, drawn = 2210, shaded = 900): Reading => ({
    step,
    page,
    graphics,
    textures: 200,
    shapes: 100,
    drawn,
    shaded,
    programs: 300,
    alike: 7,
  }),
  limits = {
    most: { page: 1000, textures: 250, shapes: 150, drawn: 2400, shaded: 1000 },
    growth: { page: 20, graphics: 10 },
    shaders: { programs: 360, alike: 10 },
    walk: { most: { page: 1100, textures: 260, shapes: 120, graphics: 400 } },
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
test("a walk reading over its limit names its step, number and limit", () => {
  assert.deepEqual(wrongIn([{ ...at("walk", 500, 390), textures: 261, shapes: 121 }], limits), [
    "walk: textures 261 MB, allowed 260",
    "walk: shapes 121 MB, allowed 120",
  ]);
  assert.deepEqual(wrongIn([{ ...at("walk", 500, 401), textures: 200, shapes: 100 }], limits), [
    "walk: graphics 401 MB, allowed 400",
  ]);
});
test("the same numbers in open are judged by the open limits", () => {
  assert.deepEqual(wrongIn([{ ...at("open", 500, 390), textures: 261, shapes: 121 }], limits), [
    "open: textures 261 MB, allowed 250",
  ]);
  assert.deepEqual(wrongIn([{ ...at("open", 500, 401), textures: 240, shapes: 140 }], limits), []);
});
test("the same step repeated may not keep growing, while different steps may differ", () => {
  assert.deepEqual(wrongIn([at("open", 500), at("menu 1", 600), at("menu 2", 615)], limits), []);
  assert.deepEqual(wrongIn([at("menu 1", 600), at("menu 4", 640, 311)], limits), [
    "menu 4: page grew 40 MB since menu 1, allowed 20",
    "menu 4: graphics grew 11 MB since menu 1, allowed 10",
  ]);
});
test("after the walk the page has its own limit and the triangles keep the general ones", () => {
  const walked = { ...at("walk", 500, 390), textures: 200, shapes: 100 },
    most = { ...limits.most, page: limits.walk.most.page };
  for (const what of ["page", "drawn", "shaded"] as const)
    for (const step of ["walk", "sound"]) {
      const told = wrongIn([walked, { ...walked, step, [what]: most[what] + 1 }], limits);
      assert.equal(
        told.filter((line) => line.startsWith(`${step}: ${what} `) && line.endsWith(`allowed ${most[what]}`)).length,
        1,
        `${step} ${what}`,
      );
    }
});
test("too many shader modules, or too many that differ only by a number, are named", () => {
  assert.deepEqual(wrongIn([{ ...at("walk", 500), programs: 361, alike: 11 }], limits), [
    "walk: programs 361 shader modules, allowed 360",
    "walk: alike 11 shader modules, allowed 10",
  ]);
});
test("two shaders that differ only by a number or a name's count have one shape", () => {
  const [own, bare] = shapesOf("let nodeVar4 = nodeUniform2 * 0.42;"),
    [same] = shapesOf("let nodeVar9 = nodeUniform7 * 0.42;"),
    [other, otherBare] = shapesOf("let nodeVar4 = nodeUniform2 * 0.5;");
  assert.equal(same, own);
  assert.notEqual(other, own);
  assert.equal(otherBare, bare);
});
