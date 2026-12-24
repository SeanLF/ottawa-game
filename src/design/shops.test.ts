import assert from "node:assert/strict";
import test from "node:test";
import { packed, roomOf, stretches } from "./shops.ts";

const shop = (from: number, to: number, kind: string, off = 0) => [from, off, to, off, 0, 8, "x", kind] as const;

test("a wall is covered from end to end, without gap or overlap, whatever the shops do", () => {
  for (const shops of [[], [shop(2, 6, "shopping/fashion_and_apparel_store")], [shop(5, 9, "a/bar"), shop(0.2, 5.4, "a/bank_or_credit_union")], [shop(-3, 4, "a/gym"), shop(3.8, 40, "a/cafe")]]) {
    const out = stretches([0, 0, 12, 0], shops);
    assert.equal(out[0].from, 0);
    assert.equal(out.at(-1)?.to, 12);
    out.slice(1).forEach((s, k) => assert.equal(s.from, out[k].to));
    assert.ok(out.every((s) => s.to > s.from));
  }
});

test("a shop on the wall across the lane does not count", () => assert.deepEqual(stretches([0, 0, 12, 0], [shop(2, 6, "a/bar", 3)]), [{ from: 0, to: 12, room: 0 }]));

test("a bank gets a bank and a shop of clothes gets clothes", () => {
  assert.deepEqual(["services_and_business/bank_or_credit_union", "food_and_drink/cafe", "food_and_drink/casual_eatery", "shopping/fashion_and_apparel_store", "shopping/food_and_beverage_store", "lifestyle_services/personal_or_beauty_service", "shopping/books_music_and_video_store", "lodging/hotel"].map(roomOf), [2, 3, 4, 5, 6, 7, 8, 1]);
});

test("the packed number keeps the part and the room", () => {
  for (let part = 0; part < 14; part += 1) for (let room = 0; room < 9; room += 1) { const f = Math.fround(packed(part, room)); assert.equal(Math.floor(f + 0.01), part); assert.equal(Math.floor(((f + 0.01) % 1) * 16), room); }
});
