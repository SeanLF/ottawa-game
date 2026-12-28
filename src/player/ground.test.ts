import assert from "node:assert/strict";
import { test } from "node:test";
import { groundChecks } from "./ground.ts";

const land = {
  at: () => undefined,
  coming: () => false,
  height: () => 5,
  low: () => null,
  roof: () => 0,
  solid: () => false,
  wet: () => 8,
};
const layers = {
  spiral: () => null,
  deck: () => 10,
  ice: () => 6,
  far: () => null,
  track: () => false,
};

test("a spiral takes precedence over a lower road, and a deck takes over strictly above its approach height", () => {
  let stair: number | null = 4;
  const ground = groundChecks(
    { ...land, low: () => 3 },
    { ...layers, spiral: () => stair },
    { eye: 7, lift: 0, floats: () => false },
  );
  assert.equal(ground.surface(0, 0, 4), 4);
  stair = null;
  assert.equal(ground.surface(0, 0, 4), 3);
  assert.equal(ground.surface(0, 0, 7.5), 6);
  assert.equal(ground.surface(0, 0, 7.51), 10);
});

test("the water counts below a deck and a floating ride uses the water level instead of the ice", () => {
  const body = { eye: 7.5, lift: 0, floats: () => true },
    ground = groundChecks(land, layers, body);
  assert.equal(ground.drowned(0, 0), true);
  assert.equal(ground.surface(0, 0, 7.5), 8);
  body.lift = 0.01;
  assert.equal(ground.drowned(0, 0), false);
});

test("a pending tile is not dry ground, and the skate track uses the player's current height", () => {
  let coming = true;
  let farReads = 0;
  const ground = groundChecks(
    { ...land, coming: () => coming },
    {
      ...layers,
      far: () => {
        farReads += 1;
        return 5;
      },
      track: (_x, _y, z) => {
        assert.equal(z, 15);
        return true;
      },
      ice: () => assert.fail("a known skate track does not need a water-ice sample"),
    },
    { eye: 12, lift: 3, floats: () => false },
  );
  assert.equal(ground.dry(0, 0), false);
  assert.equal(farReads, 0);
  coming = false;
  assert.equal(ground.dry(0, 0), true);
  assert.equal(farReads, 1);
  assert.equal(ground.onIce(0, 0), true);
});
