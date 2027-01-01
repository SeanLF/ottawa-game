import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { foliage } from "./cards.ts";
import { forms, table } from "./stand.ts";

test("forms with the same leaf share one picture, because each copy fills the graphics card again", async (t) => {
  t.mock.method(THREE.TextureLoader.prototype, "loadAsync", async () => new THREE.Texture());
  const names = forms.flatMap((form) => ["sprig", "bunch"].map((card) => `${card}-${table.forms[form].leaf}`)),
    came = await Promise.all(names.map(foliage));
  assert.ok(new Set(names).size < names.length);
  assert.equal(new Set(came).size, new Set(names).size);
});
