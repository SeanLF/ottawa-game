import assert from "node:assert/strict";
import { test } from "node:test";
import { kindOf, pairOf } from "./kinds.ts";

const kind = (key: string, attributes: string[] = [], type = "MeshStandardMaterial") =>
  kindOf({ key, type, has: (name) => attributes.includes(name) });
test("game materials get a kind by their key", () => {
  assert.deepEqual(
    ["ground", "nordic brick", "selffalsefalsefalsefalse", "paving fans", "housewall"].map((k) => kind(k, ["color"])),
    ["ground", "house", "plain", "paving", "piece"],
  );
});
test("shadow blobs, own shaders and flat tree pictures are left out", () => {
  assert.equal(kind("selffalsefalsefalsefalse", [], "ShadowMaterial"), "none");
  assert.equal(kind("mist", [], "ShaderMaterial"), "none");
  assert.equal(kind("tree-flat"), "none");
});
test("an unknown material is plain, and a stone name without colours too", () => {
  assert.equal(kind("MeshStandardMaterial Mesh"), "plain");
  assert.equal(kind("sandstone_rough"), "plain");
  assert.equal(kind("sandstone_rough", ["color"]), "piece");
});
test("beds that only cast a shadow stand where their plants stand", () => {
  assert.equal(kind("MeshBasicMaterial plant", ["tree", "kind"]), "leaf");
  assert.equal(kind("MeshBasicMaterial plant", ["tree", "kind", "part"]), "shrub");
});
test("a pair is read from a define", () => {
  assert.deepEqual(pairOf("vec2(70.0, 90.5)", [0, 1]), [70, 90.5]);
  assert.deepEqual(pairOf(undefined, [-2, -1]), [-2, -1]);
});
test("furniture that brings its own picture keeps it, whatever its name", () => {
  const wood = { key: "wood", type: "MeshStandardMaterial", has: (name: string) => name === "color" };
  assert.equal(kindOf({ ...wood, picture: true }), "plain");
  assert.equal(kindOf(wood), "piece");
});

test("each part of a fountain takes the fountain skin", () => {
  for (const part of ["stone", "water", "falls"]) assert.equal(kind(`fountain ${part}`), "fountain");
});
test("only a sign with lettering gets the street sign look, so flags and boards of landmarks keep their colours", () => {
  assert.equal(kind("sign", ["cell", "board", "ink"]), "sign");
  assert.equal(kind("sign", ["color"]), "piece");
});
