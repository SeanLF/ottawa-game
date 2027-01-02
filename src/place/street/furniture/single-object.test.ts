import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import raw from "../../../../builder/kinds.json" with { type: "json" };
import type { Kind } from "../../../base/design/item-kind.ts";
import { FLARE, grouped, POOL } from "./part-layout.ts";
import { standing } from "./random-picks.ts";
import { single } from "./single-object.ts";

const kinds = raw as unknown as Kind[];
test("every furniture kind carries the same layers as the live kind", () => {
  for (const [index, kind] of kinds.entries()) {
    const seen: string[] = [],
      words: string[] = [],
      fake = (shape: string, _tone: Float32Array, word?: string) => {
        seen.push(shape);
        if (word) words.push(word);
        return new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), 1);
      },
      object = single(kinds, index, fake, ["word"]),
      extra =
        kind.name === "blade_high" || kind.name === "blade_low"
          ? standing(kinds, [[kinds.findIndex((one) => one.name === "street_post"), 0, 0, 0, 0, null, 1]]).parts
          : [],
      expected = [...standing(kinds, [[index, 0, 0, 0, 0, null, 1, "word"]]).parts, ...extra];
    const layers = grouped(
      expected.filter((p) => p.shape !== POOL && p.shape !== FLARE),
      () => 0,
    ).flatMap((g) => Array.from({ length: g.count }, () => g.shape));
    assert.deepEqual(seen.sort(), layers.sort(), kind.name);
    assert.equal(object.children.length, layers.length, kind.name);
    if (expected.some((part) => part.words?.length)) assert.ok(words.length > 0, kind.name);
  }
});
