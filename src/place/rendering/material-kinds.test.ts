import assert from "node:assert/strict";
import { test } from "node:test";
import { MeshStandardMaterial } from "three";
import looks from "../../base/contracts/material-looks.json" with { type: "json" };
import { family, optionsOf } from "../../base/contracts/material-looks.ts";
import { declaredLook, keyed, named } from "../../base/drawing/shader-nodes/material-names.ts";
import { type Kind, kindOf } from "./material-classes.ts";

const rows = {
  blade: ["low-turf", "low-core"],
  none: ["tree-flat", "low-card", "low-near", "bank", "rink"],
  ground: ["ground"],
  road: ["deck", "lane", "track"],
  paving: [
    "paving fans",
    "paving herringbone",
    "paving flags",
    "paving cobbles",
    "paving calcada",
    "paving kerb",
    "paving slab",
    "paving stone",
  ],
  house: [
    "nordic brick",
    "nordic ashlar",
    "nordic rubble",
    "nordic render",
    "nordic boards",
    "nordic slate",
    "nordic seam",
    "nordic copper",
    "nordic paint",
    "nordic glass",
    "nordic lit",
    "nordic shop glass",
    "nordic glow",
  ],
  masonry: ["masonry", "shore"],
  brick: ["wall", "beam"],
  roof: ["roofAir2"],
  thing: ["furniture"],
  placed: ["placed today", "placed solarpunk", "placed both"],
  leaf: ["leaf-grown", "leaf-maple", "leaf-spruce", "leaf-elm", "leaf-locust"],
  bark: ["wood-grown"],
  shrub: ["shrub", "shrub near", "shrub far", "shrub middle", "shrub speck", "shrub-shade"],
  glass: ["houseglass", "partglass", "pane", "clearpane"],
  glow: ["lampglass"],
  water: ["water"],
  fountain: ["fountain stone", "fountain water", "fountain falls"],
  line: ["line", "mark"],
  sign: ["sign"],
  flag: ["country flag"],
  cover: ["covers"],
  piece: ["housewall", "partsolid"],
} satisfies Partial<Record<Kind, string[]>>;

test("source material names keep their WebGPU kinds", () => {
  assert.deepEqual(Object.values(rows).flat().toSorted(), Object.keys(looks).toSorted());
  for (const [kind, keys] of Object.entries(rows))
    for (const key of keys)
      assert.equal(
        kindOf({ key, type: "MeshStandardMaterial", has: (name) => name === "cell" || name === "color" }),
        kind,
        key,
      );
});

test("material look options keep the existing shared skin choices", () => {
  for (const key of rows.paving) assert.equal(optionsOf(key, "paving").pattern, key.slice("paving ".length));
  for (const key of rows.house) {
    const coat = key.slice("nordic ".length);
    assert.equal(optionsOf(key, "house").coat, coat === "shop glass" ? "shop" : coat);
  }
  for (const key of rows.fountain) assert.equal(optionsOf(key, "fountain").part, key.slice("fountain ".length));
  assert.deepEqual(
    rows.road.map((key) => optionsOf(key, "road").road),
    rows.road,
  );
  assert.deepEqual(
    rows.blade.map((key) => optionsOf(key, "blade").height),
    [5.5, 15],
  );
  assert.deepEqual(
    rows.masonry.map((key) => optionsOf(key, "masonry").shore),
    [false, true],
  );
  assert.deepEqual(
    rows.glass.map((key) => optionsOf(key, "glass").clear),
    [false, false, false, true],
  );
  assert.deepEqual(
    rows.line.map((key) => optionsOf(key, "line").bridge),
    [true, false],
  );
  assert.deepEqual(
    rows.piece.map((key) => optionsOf(key, "piece").side),
    ["front", "double"],
  );
});

test("a cloned material keeps its declared look through a display name change", () => {
  const original = named(family("leaf", "grown"), new MeshStandardMaterial());
  assert.equal(original.name, "leaf-grown");
  const clone = original.clone();
  clone.name = "a tree";
  assert.equal(declaredLook(clone), "leaf-grown");
  assert.equal(declaredLook(new MeshStandardMaterial({ name: "leaf-grown" })), undefined);
});

test("a declaration can keep the display name and set the shader cache key", () => {
  const wall = keyed("housewall", new MeshStandardMaterial());
  assert.equal(wall.name, "");
  assert.equal(wall.customProgramCacheKey(), "housewall");
  assert.equal(declaredLook(wall), "housewall");
});

test("unknown declared looks fail with the material name", () => {
  assert.throws(() => Reflect.apply(family, undefined, ["paving", "unknown"]), /paving unknown/);
  const material = new MeshStandardMaterial();
  material.userData.materialLook = "unknown";
  assert.throws(() => declaredLook(material), /unknown/);
});

test("an unknown variant does not select a shared WebGPU material", () => {
  for (const key of [
    "paving unknown",
    "nordic unknown",
    "placed unknown",
    "leaf-unknown",
    "wood-unknown",
    "shrub unknown",
    "low-unknown",
  ])
    assert.equal(kindOf({ key, type: "MeshStandardMaterial", has: () => false }), "plain", key);
});
