import assert from "node:assert/strict";
import { test } from "node:test";
import { grow, seeds, species, variantOf } from "./grown.ts";
import { KINDS } from "./kinds.ts";

test("positions choose one of the reusable tree shapes", () => {
  assert.equal(seeds.length, 3);
  const variants = Array.from({ length: 100 }, (_, i) => variantOf(i - 50, i * -3));
  assert.deepEqual(
    [...new Set(variants)].sort(),
    seeds.map((_, i) => i),
  );
  assert.equal(variants[17], variantOf(-33, -51));
});

test("each species row describes branches, a leaf card and a numeric crown", () => {
  const rows = Object.entries(species);
  assert.ok(rows.length > 0);
  for (const [kind, row] of rows) {
    assert.ok((KINDS as readonly string[]).includes(kind));
    assert.deepEqual(Object.keys(row).sort(), ["branches", "evergreen", "leaf", "size", "spread", "tilt", "weep"]);
    assert.equal(typeof row.branches, "object");
    assert.ok(row.leaf.length > 0);
    assert.equal(row.size.length, 2);
    assert.ok(row.size[0] > 0 && row.size[0] < row.size[1]);
    assert.ok(Number.isFinite(row.spread) && row.spread > 0.4 && row.spread < 1.5);
    assert.ok(Number.isFinite(row.tilt) && row.tilt > 0 && row.tilt < 4);
    assert.ok(Number.isFinite(row.weep) && row.weep >= 0 && row.weep <= 1);
    assert.ok(row.evergreen === 0 || row.evergreen === 1);
  }
});

test("broadleaf species differ in their branch numbers, leaf cards and crown shape", () => {
  const broadleaf = Object.keys(species)
    .filter((kind) => kind !== "spruce")
    .sort();
  assert.deepEqual(broadleaf, ["birch", "bloom", "elm", "linden", "locust", "maple", "oak", "willow"]);
  const rows = broadleaf.map((kind) => species[kind as keyof typeof species]!),
    leaves = new Set(rows.map((row) => row.leaf)),
    shapes = new Set(
      rows.map((row) => JSON.stringify({ branches: row.branches, spread: row.spread, tilt: row.tilt, weep: row.weep })),
    );
  assert.equal(leaves.size, rows.length);
  assert.equal(shapes.size, rows.length);
  assert.ok(species.elm!.spread < species.oak!.spread);
  assert.ok(species.birch!.spread < species.oak!.spread);
  assert.ok(species.elm!.branches.upPull! > species.oak!.branches.upPull!);
  assert.ok(species.willow!.weep > 0 && species.willow!.branches.droop! > species.oak!.branches.droop!);
});

test("generated trees have repeatable skeletons, bounded crown size and cheaper levels", () => {
  for (const row of Object.values(species)) {
    for (const seed of seeds) {
      const near = grow(row, seed, "near", 0.4),
        middle = grow(row, seed, "middle", 0.4),
        light = grow(row, seed, "light", 0.4),
        repeat = grow(row, seed, "near", 0.4),
        triangles = ({ wood, leaves }: typeof near) => (wood.index!.count + leaves.index!.count) / 3;
      assert.deepEqual(near.wood.attributes.position.array, repeat.wood.attributes.position.array);
      assert.deepEqual(near.leaves.attributes.position.array, repeat.leaves.attributes.position.array);
      assert.ok(triangles(near) <= 3000);
      assert.ok(triangles(middle) <= 400);
      assert.ok(triangles(light) <= 150);
      assert.ok(triangles(middle) < triangles(near));
      assert.ok(triangles(light) < triangles(middle));
      near.leaves.computeBoundingBox();
      near.wood.computeBoundingBox();
      for (const box of [near.leaves.boundingBox!, near.wood.boundingBox!]) {
        assert.ok(box.max.y <= 1.00001 && -box.min.y < 0.02);
        assert.ok(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z) <= 0.4 * row.spread + 0.00001);
      }
    }
  }
});

test("generated shapes carry the attributes the tree materials and placement read", () => {
  for (const row of Object.values(species)) {
    const shape = grow(row, seeds[0], "near", 0.4),
      wood = shape.wood,
      leaves = shape.leaves;
    assert.deepEqual(Object.keys(wood.attributes).sort(), ["normal", "position", "uv"]);
    assert.deepEqual(Object.keys(leaves.attributes).sort(), ["color", "normal", "position", "uv"]);
    assert.ok(wood.index && leaves.index && wood.index.count > 0 && leaves.index.count > 0);
    assert.equal(leaves.attributes.color.itemSize, 3);
    assert.ok(leaves.attributes.color.count === leaves.attributes.position.count);
    for (let i = 0; i < leaves.attributes.color.count; i += 1) {
      assert.ok(leaves.attributes.color.getX(i) >= 0 && leaves.attributes.color.getX(i) <= 1);
      assert.ok(leaves.attributes.color.getY(i) >= 0 && leaves.attributes.color.getY(i) <= 1);
      assert.ok(leaves.attributes.color.getZ(i) >= 0 && leaves.attributes.color.getZ(i) <= 2.3);
    }
    for (const value of leaves.attributes.normal.array) assert.ok(Number.isFinite(value));
    assert.ok(leaves.attributes.uv.count === leaves.attributes.position.count);
  }
});

test("the spruce row makes a tapering conifer with needle clump cards", () => {
  const row = species.spruce;
  assert.ok(row);
  assert.equal(row.leaf, "spruce-clump");
  assert.equal(row.evergreen, 1);
  assert.ok(grow(row, seeds[0], "near", 0.4).leaves.attributes.color.getZ(0) > 1.01);
  for (const seed of seeds) {
    const leaves = grow(row, seed, "near", 0.4).leaves,
      at = leaves.attributes.position,
      sums = [0, 0, 0, 0],
      counts = [0, 0, 0, 0];
    for (let i = 0; i < at.count; i += 1) {
      const band = Math.min(3, Math.max(0, Math.floor(at.getY(i) * 4)));
      sums[band] += Math.hypot(at.getX(i), at.getZ(i));
      counts[band] += 1;
    }
    const widths = sums.map((sum, i) => sum / counts[i]);
    assert.ok(widths.every((width) => Number.isFinite(width)));
    assert.ok(widths[0] > widths[3] * 1.35);
  }
});
