import assert from "node:assert/strict";
import { test } from "node:test";
import { WORN } from "./clothes.ts";
import { hiddenPart } from "./clothing-masks.ts";

test("garments exchange covered geometry for the corresponding outer layer", () => {
  const hidden = (pieces: number) =>
    Array.from({ length: 15 }, (_, part) => part).filter((part) => hiddenPart(part, pieces));
  assert.deepEqual(hidden(0), [5, 6, 7, 9]);
  assert.deepEqual(hidden(WORN.hat), [5, 9, 14]);
  assert.deepEqual(hidden(WORN.boots), [5, 6, 7, 13]);
  assert.deepEqual(hidden(WORN.scarf | WORN.gloves), [6, 7, 9]);
  assert.deepEqual(hidden(15), [13, 14]);
});
