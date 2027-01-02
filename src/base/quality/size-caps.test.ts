import assert from "node:assert/strict";
import { test } from "node:test";
import levels from "./levels.json" with { type: "json" };
import { inFours, shrunk } from "./size-caps.ts";

const rows = levels.tablet.hallPictures;

test("a painting comes to the long side its row allows and keeps its shape", () => {
  assert.deepEqual(shrunk(1024, 768, "painting", rows), [512, 384]);
  assert.deepEqual(shrunk(684, 1024, "painting", rows), [342, 512]);
});

test("a picture that is already small enough is left alone", () => {
  assert.deepEqual(shrunk(384, 384, "surface", rows), [384, 384]);
  assert.deepEqual(shrunk(512, 256, "painting", rows), [512, 256]);
});

test("a sign sheet shrinks by one factor however long it grows", () => {
  assert.deepEqual(shrunk(1024, 2048, "sign", rows), [512, 1024]);
  assert.deepEqual(shrunk(1024, 4096, "sign", rows), [512, 2048]);
});

test("the sides come to whole blocks of four, because a packed picture has no other sizes", () => {
  assert.deepEqual(inFours(512, 307), [512, 308]);
  assert.deepEqual(inFours(512, 1), [512, 4]);
});
