import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { cards } from "../../../base/asset-loading/cards.ts";
import { LIST } from "../../../base/asset-loading/texture-list.ts";
import { foliage } from "./leaf-textures.ts";
import { forms, table } from "./tree-forms.ts";

test("forms with the same leaf share one picture, because each copy fills the graphics card again", async (t) => {
  t.mock.method(THREE.TextureLoader.prototype, "loadAsync", async () => new THREE.Texture());
  const names = [...forms, ...forms].flatMap((form) =>
      ["sprig", "bunch"].map((card) => `${card}-${table.forms[form].leaf}`),
    ),
    came = await Promise.all(names.map(foliage));
  assert.equal(new Set(came).size, new Set(names).size);
});
test("a packed card belongs to a form, and was baked with the cut-offs that the game uses", () => {
  const leaves = new Set(forms.map((form) => table.forms[form].leaf));
  for (const name of [...cards.packed, ...cards.beside]) {
    assert.ok(leaves.has(name.split("-")[1]), name);
    const row = LIST.find(({ id }) => id === `trees-${name}`);
    assert.deepEqual(row?.cuts, Object.values(cards.cuts));
    assert.equal(row?.edges, undefined, "a new colour under the holes takes the dark seams from between the leaves");
  }
});
