import assert from "node:assert/strict";
import test from "node:test";
import { BACK, inside } from "./interior.ts";

test("goods stand between the glass and a back wall under a metre in, within the window", () => {
  for (let kind = 0; kind < 4; kind += 1) {
    const cards = inside(kind, 1, 4, 0.7, 2.8, 17);
    assert.ok(cards.length > 5 && cards.length < 80, `${cards.length}`);
    assert.ok(cards.every((c) => c.u0 >= 1 && c.u1 <= 4 && c.out >= BACK && c.out < -0.1 && c.y1 <= 2.8));
  }
});
test("a sliver of glass beside a door stays empty", () => {
  assert.deepEqual(inside(0, 1, 1.3, 0.7, 2.8, 1), []);
});
