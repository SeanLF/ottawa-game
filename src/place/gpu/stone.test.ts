import assert from "node:assert/strict";
import { test } from "node:test";
import rows from "./stone.json" with { type: "json" };

test("the stone hues add up to one and span the photos from buff to soot", () => {
  const shares = rows.palette.map((row) => row.share);
  assert.equal(rows.palette.length, 7);
  assert.ok(Math.abs(shares.reduce((sum, share) => sum + share, 0) - 1) < 1e-9);
  assert.ok(shares.every((share) => share > 0));
  assert.ok(new Set(rows.palette.map((row) => row.colour.join())).size === 7);
  const bright = rows.palette.find((row) => row.name === "pale buff")!.colour;
  const soot = rows.palette.find((row) => row.name === "soot")!.colour;
  assert.ok(bright[0] > soot[0] * 3);
});

test("every course is a real sandstone block and dressed stone is larger and smoother", () => {
  const { wall, dressed } = rows;
  for (const [low, high] of [wall.splitY, [wall.bandY - wall.splitY[1], wall.bandY - wall.splitY[0]]])
    assert.ok(low >= 0.1 - 1e-9 && high <= 0.35 + 1e-9);
  for (const [low, high] of [wall.splitX, [wall.bandX - wall.splitX[1], wall.bandX - wall.splitX[0]]])
    assert.ok(low >= 0.2 - 1e-9 && high <= 0.7 + 1e-9);
  assert.ok(dressed.bandY > wall.bandY && dressed.bandX > wall.bandX);
  assert.ok(dressed.bump < wall.bump && dressed.joint < wall.joint);
});
