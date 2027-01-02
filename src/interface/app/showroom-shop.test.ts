import assert from "node:assert/strict";
import { test } from "node:test";
import { shop } from "./showroom-shop.ts";

test("shop fills an outline with its own goods and seed changes the arrangement", () => {
  const outline = { x: -1.2, y: 2.8, w: 2.4, d: 0.45 },
    one = shop("bakery-shelves", outline, 1),
    again = shop("bakery-shelves", outline, 1),
    two = shop("bakery-shelves", outline, 2);
  assert.ok(one.length > 0);
  assert.deepEqual(one, again);
  assert.notDeepEqual(one, two);
  for (const place of one) {
    assert.ok(place.at[0] >= outline.x && place.at[0] <= outline.x + outline.w);
    assert.ok(place.at[1] >= outline.y && place.at[1] <= outline.y + outline.d);
    assert.ok((place.up ?? 0) >= 0);
  }
  assert.deepEqual(shop("unknown", outline, 1), []);
});
