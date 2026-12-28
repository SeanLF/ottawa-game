import assert from "node:assert/strict";
import { test } from "node:test";
import { againstBoxes } from "./box-contact.ts";

const box = { x: 0, y: 0, dx: 1, dy: 0, front: 2, rear: -2, wide: 2 };
const hull = () => [[0, 0.5]] as const;

test("a box takes its share of an impact before the next hull overlap is sampled", () => {
  const me = { x: 0, y: 1.125 },
    second = { ...box, z: 0 },
    shares: [number, number, number][] = [];
  const { met, touch } = againstBoxes(
    me,
    { face: 0 },
    {
      boxes: [box, second],
      hull,
      yields: (_box, x, y) => {
        shares.push([x, y, me.y]);
        return 0.5;
      },
    },
  );
  assert.deepEqual(shares, [
    [0, -0.375, 1.125],
    [0, -0.1875, 1.3125],
  ]);
  assert.deepEqual(me, { x: 0, y: 1.40625 });
  assert.equal(met, second);
  assert.deepEqual(touch, { at: { x: 0, y: 0.625 }, n: { x: 0, y: 1 }, deep: 0.375 });
});

test("a clear hull neither pushes the player nor asks a vehicle to yield", () => {
  const me = { x: 0, y: 2 };
  const result = againstBoxes(
    me,
    { face: 0 },
    {
      boxes: [box],
      hull,
      yields: () => assert.fail("clear vehicles do not yield"),
    },
  );
  assert.deepEqual(result, { met: null, touch: null });
  assert.deepEqual(me, { x: 0, y: 2 });
});
