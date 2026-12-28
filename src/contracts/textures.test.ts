import assert from "node:assert/strict";
import { test } from "node:test";
import { pictures, pictureOf, pictureWide } from "./textures.ts";

test("every picture row has a positive width, source and CC0 licence", () => {
  assert.ok(pictures.length >= 13);
  for (const name of pictures) {
    assert.ok(pictureWide(name) > 0, name);
    assert.match(pictureOf(name).source, /Poly Haven/);
    assert.equal(pictureOf(name).licence, "CC0");
  }
});
