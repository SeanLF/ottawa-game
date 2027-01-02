import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DataTexture, RGFormat } from "three";
import { firstTwo, halved, hasBlue } from "./channels.ts";

const some = Uint8Array.from({ length: 256 }, (_, k) => (k * 37) % 256);

test("a ground picture in two channels keeps every red and green value as it was", () => {
  const two = firstTwo(some);
  assert.equal(two.length, some.length / 2);
  for (let k = 0; k < some.length / 4; k += 1)
    assert.deepEqual([two[k * 2], two[k * 2 + 1]], [some[k * 4], some[k * 4 + 1]]);
});
test("one point of water is enough to keep the blue channel", () => {
  const dry = some.map((v, k) => (k % 4 === 2 ? 0 : v));
  assert.equal(hasBlue(dry), false);
  dry[254] = 1;
  assert.equal(hasBlue(dry), true);
});
test("halving changes what goes to the graphics card and leaves the numbers that the game itself reads", () => {
  const t = new DataTexture(some, 8, 8),
    read = t.image.data;
  halved(t);
  assert.equal(t.format, RGFormat);
  assert.equal(read, some);
  assert.deepEqual([t.image.width, t.image.height, (t.image.data as Uint8Array).length], [8, 8, 128]);
});
test("the ground reads only red and green of the map of ways", () => {
  const shader = readFileSync("src/place/rendering/ground.ts", "utf8"),
    used = [...shader.matchAll(/\bways\.(\w+)/g)].map(([, c]) => c);
  assert.deepEqual(new Set(used), new Set(["r", "g"]));
});
