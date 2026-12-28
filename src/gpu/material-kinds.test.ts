import assert from "node:assert/strict";
import { test } from "node:test";
import { type Kind, kindOf } from "./kinds.ts";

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
  leaf: ["leaf-grown"],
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
  for (const [kind, keys] of Object.entries(rows))
    for (const key of keys)
      assert.equal(
        kindOf({ key, type: "MeshStandardMaterial", has: (name) => name === "cell" || name === "color" }),
        kind,
        key,
      );
});
