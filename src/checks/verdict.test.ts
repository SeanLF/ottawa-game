import assert from "node:assert/strict";
import { test } from "node:test";
import { patches, type Square, verdict } from "./verdict.ts";

const plain: Square = { ground: 70, top: 70, least: 70, most: 70, house: 0, solid: false, deck: null, held: Infinity };
test("a street with nothing on it is right, and so is a house that is drawn and stops him", () => {
  assert.equal(verdict(plain), null);
  assert.equal(verdict({ ...plain, top: 80, least: 79, most: 80, house: 10, solid: true }), null);
});
test("what stops or carries him must be drawn", () => {
  assert.equal(verdict({ ...plain, house: 8, solid: true }), "wall unseen");
  assert.equal(verdict({ ...plain, solid: true }), "solid unseen");
  assert.equal(verdict({ ...plain, deck: 78 }), "deck unseen");
  assert.equal(verdict({ ...plain, deck: 78, top: 78, least: 78, most: 78 }), null);
});
test("a drawn body that nothing holds is found, but not beside a wall, a rail or a post, and not a bridge that carries", () => {
  const body = { ...plain, top: 73, least: 73, most: 73 };
  assert.equal(verdict(body), "drawn, open");
  assert.equal(verdict({ ...body, held: 0.5 }), null);
  assert.equal(verdict({ ...body, deck: 73.2 }), null);
  assert.equal(verdict({ ...body, least: 70.2 }), null);
});
test("squares that touch are one place, and other faults beside them another", () => {
  const found = patches([
    { x: 0, y: 0, key: "a" },
    { x: 1, y: 1, key: "a" },
    { x: 2, y: 1, key: "b" },
    { x: 9, y: 9, key: "a" },
  ]);
  assert.deepEqual(
    found.map(({ key, squares }) => [key, squares]),
    [
      ["a", 2],
      ["b", 1],
      ["a", 1],
    ],
  );
});
