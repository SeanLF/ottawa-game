import assert from "node:assert/strict";
import test from "node:test";
import told from "./rooms.json" with { type: "json" };
import { bayOf, fitted, inDream, PLANS, packed, roomOf, stretches } from "./shops.ts";

const shop = (from: number, to: number, kind: string, off = 0, name = "x") =>
  [from, off, to, off, 0, 8, name, kind] as const;

test("a wall is covered from end to end, without gap or overlap, and cut only at a pier", () => {
  for (const long of [0.9, 12, 47.3])
    for (const shops of [
      [],
      [shop(2, 6, "shopping/fashion_and_apparel_store")],
      [shop(5, 9, "a/bar"), shop(0.2, 5.4, "a/bank_or_credit_union")],
      [shop(-3, 4, "a/gym"), shop(3.8, 40, "a/cafe")],
    ]) {
      const out = stretches([0, 0, long, 0], shops, 0.4),
        bay = bayOf(long, 0.4);
      assert.equal(out[0].from, 0);
      assert.equal(out.at(-1)?.to, long);
      out.slice(1).forEach((s, k) => {
        assert.equal(s.from, out[k].to);
        assert.ok(Math.abs(s.from / bay - Math.round(s.from / bay)) < 1e-6);
      });
      assert.ok(out.every((s) => s.to > s.from && (s.room || s.to - s.from < bay * 3.001)));
    }
});

test("a shop on the wall across the lane does not count", () =>
  assert.ok(stretches([0, 0, 12, 0], [shop(2, 6, "a/bar", 3)]).every((s) => s.room === 0)));

test("a bank gets a bank, a shop of clothes gets clothes, and what nobody knows is an office", () => {
  const name = (kind: string, called = "") => told.rooms.find((r) => r.room === roomOf(kind, called))?.name;
  assert.deepEqual(
    [
      "services_and_business/bank_or_credit_union",
      "food_and_drink/cafe",
      "food_and_drink/casual_eatery",
      "shopping/fashion_and_apparel_store",
      "shopping/food_and_beverage_store",
      "lifestyle_services/personal_or_beauty_service",
      "shopping/books_music_and_video_store",
      "shopping/flowers_and_gifts_store",
      "lodging/hotel",
      "shopping/shopping",
    ].map((k) => name(k)),
    ["bank", "cafe", "restaurant", "clothes", "grocery", "salon", "books", "gifts", "lobby", "office"],
  );
  assert.equal(name("shopping/books_music_and_video_store", "Parking Indigo"), "office");
});

test("no two shops next to each other have the same arrangement, today or in Solarpunk", () => {
  const walls = Array.from({ length: 12 }, (_, k) => ({ line: [k * 14, 0, k * 14 + 14, 0], seed: (k * 17.3) % 97 })),
    shops = walls.flatMap((_, k) =>
      k % 3 ? [shop(k * 14 + 1, k * 14 + 13, k % 2 ? "a/cafe" : "a/bank_or_credit_union")] : [],
    ),
    all = fitted(walls, shops).flat();
  assert.ok(all.length >= 12);
  all.slice(1).forEach((s, k) => {
    const was = all[k];
    assert.notDeepEqual([s.room, s.plan], [was.room, was.plan]);
    assert.notDeepEqual([inDream(s.room, s.plan), s.plan], [inDream(was.room, was.plan), was.plan]);
  });
});

test("every kind of shop has all its arrangements, each a different one", () => {
  for (const { plans } of told.rooms) {
    assert.equal(plans.length, PLANS);
    assert.equal(new Set(plans.map(String)).size, PLANS);
  }
  for (const room of [...told.unknown, ...[0, 1, 2, 3].flatMap((p) => [inDream(1, p), inDream(2, p)])])
    assert.ok(told.rooms.some((r) => r.room === room));
});

test("the packed number keeps the part, the room and the arrangement, also for a part that has no door", () => {
  for (let part = -14; part < 14; part += 1)
    for (let room = 0; room < 16; room += 1)
      for (let plan = 0; plan < PLANS; plan += 1) {
        const f = Math.fround(packed(part, room, plan)) + 0.005;
        assert.equal(Math.floor(f), part);
        assert.equal(Math.floor((f - Math.floor(f)) * 64), room * PLANS + plan);
      }
});
