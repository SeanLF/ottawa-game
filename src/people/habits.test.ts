import assert from "node:assert/strict";
import { test } from "node:test";
import { ACTS } from "./elder.ts";
import { ABOVE, BELOW } from "./parents.ts";
import { ASKS } from "./press.ts";
import { MADE, WALKS as NIGHTS } from "./nightly.ts";
import { LOW, WALKS } from "./unhoused.ts";
import { doing, fits, kindFor, LEARNT, party, ROWS, SLOWED } from "./habits.ts";
import { HOLDS } from "./holds.ts";
import { MOVES } from "./moves.ts";

const lots = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const many = (stand: boolean, hour: number, chill = 0, rain = 0) => {
  const chance = lots(7);
  return Array.from({ length: 3000 }, () => party(stand, { hour, chill, rain }, chance));
};
test("at every hour, in every weather, there is somebody to send out", () => {
  for (let hour = 0; hour < 24; hour += 0.5)
    for (const chill of [0, 1])
      for (const rain of [0, 1])
        for (const stand of [true, false])
          assert.ok(
            ROWS.some((r) => (r.stand ?? false) === stand && fits(r, { hour, chill, rain })),
            `${hour} ${chill} ${rain}`,
          );
});
test("joggers run in the morning, not at noon, in deep winter or in heavy rain", () => {
  const runs = (l: ReturnType<typeof many>) => l.filter((p) => p.id.startsWith("jog")).length;
  assert.ok(runs(many(false, 8)) > 100);
  assert.equal(runs(many(false, 13)), 0);
  assert.equal(runs(many(false, 8, 1)), 0);
  assert.equal(runs(many(false, 8, 0, 0.8)), 0);
});
test("nobody runs indoors", () => {
  for (let hour = 0; hour < 24; hour += 1)
    assert.ok(
      ROWS.some((r) => !r.stand && fits(r, { hour, chill: 0, rain: 0, inside: true })) &&
        ROWS.every((r) => !r.out || !fits(r, { hour, chill: 0, rain: 0, inside: true })),
    );
});
test("two who walk side by side share one umbrella", () => {
  for (const p of many(false, 10, 0, 0.5)) assert.ok(p.members.every((m, k) => k === 0 || m.back !== 0 || !m.brolly));
});
test("small children are never out alone, nor at night", () => {
  for (const p of many(false, 16))
    if (p.members.some((m) => m.as === "child" && m.size < 0.9)) assert.ok(p.members.some((m) => m.as === "adult"));
  assert.ok(many(false, 23).every((p) => p.members.every((m) => m.as !== "child")));
});
test("old pairs go slower than everybody else, people in a hurry faster than all but runners", () => {
  const all = many(false, 8.2),
    of = (id: string) => all.filter((p) => p.id === id).map((p) => p.pace),
    rest = all.filter((p) => !p.members.some((m) => m.as === "old")).map((p) => p.pace);
  assert.ok(Math.max(...of("old pair")) < 1 && Math.max(...of("old pair")) <= Math.min(...rest) + 0.05);
  assert.ok(Math.min(...of("hurry")) > Math.max(...of("alone")));
});
test("umbrellas open in the rain, only in a free hand, and close again", () => {
  assert.deepEqual(doing({ act: "walk", brolly: true }, "bag", 0.5), { act: "umbrella", carry: "umbrella" });
  assert.deepEqual(doing({ act: "walk", brolly: true }, "bag", 0), { act: "bag", carry: "bag" });
  assert.deepEqual(doing({ act: "pram", brolly: true }, "pram", 0.5), { act: "pram", carry: "pram" });
  assert.deepEqual(doing({ act: "stand", brolly: true }, "", 0.5), { act: "umbrella-stand", carry: "umbrella" });
});
test("every habit names a motion that exists", () => {
  const known = new Set([
    "walk",
    "stand",
    "talk",
    "hear",
    "phone",
    ...Object.keys(MOVES),
    ...Object.keys(HOLDS),
    ...Object.keys(ACTS),
    ...Object.keys(BELOW),
    ...Object.keys(ABOVE),
    ...Object.keys(ASKS),
    ...Object.keys(WALKS),
    ...Object.keys(LOW),
    ...Object.keys(MADE),
    ...Object.keys(NIGHTS),
    "films",
  ]);
  for (const p of [...many(false, 8), ...many(true, 12)])
    for (const m of p.members) for (const rain of [0, 1]) assert.ok(known.has(doing(m, m.carry, rain).act), m.act);
});
test("roles choose from their own people, and nobody meets a twin while others are free", () => {
  const ids = ["Female_Adult_01", "Male_Adult_05", "Female_Adult_02", "Female_Child_01"];
  assert.equal(kindFor("child", ids, 3, new Set(), 0.99), 3);
  assert.equal(kindFor("old", ids, 3, new Set(), 0.5), 1);
  for (let k = 0; k < 10; k += 1) assert.notEqual(kindFor("adult", ids, 3, new Set([0]), k / 10), 0);
});
test("in the 1890s nobody jogs or carries a phone, a cup or a backpack", () => {
  let t = 0.137;
  const chance = () => (t = (t * 7.31 + 0.1713) % 1);
  for (let k = 0; k < 600; k += 1)
    for (const stand of [true, false])
      for (const only of [undefined, "students"])
        for (const m of party(stand, { hour: 17, chill: 0.2, rain: 0, past: true, of: only }, chance).members)
          assert.ok(!["jog", "phone"].includes(m.act) && !["phone", "cup"].includes(m.carry) && !m.pack);
});
test("who leans on a cane or a walker is old, goes slowly, and what they lean on is known", () => {
  const leans = (act: string): boolean => act.startsWith("cane") || act.startsWith("rolls"),
    all = many(false, 12).filter((p) => p.members.some((m) => leans(m.act)));
  assert.ok(all.length > 3);
  for (const p of all) {
    assert.ok(p.pace < 0.75);
    for (const m of p.members)
      if (leans(m.act)) {
        assert.equal(m.as, "old");
        assert.ok(LEARNT[m.act] && p.pace < (SLOWED[m.act] ?? 0));
      }
  }
});
test("a party has no twins, even where everybody else of their kind is about already", () => {
  const ids = ["Female_Adult_02", "Female_Adult_05", "Male_Adult_02"],
    all = new Set([0, 1, 2]);
  for (let at = 0; at < 1; at += 0.1) {
    const mine = new Set<number>();
    for (let k = 0; k < 3; k += 1) mine.add(kindFor("office", ids, 3, all, at, mine));
    assert.equal(mine.size, 3);
  }
});
test("a child on the shoulders is small, goes where the one below goes, and that one walks", () => {
  const all = many(false, 12).filter((p) => p.members.some((m) => m.act === "high"));
  assert.ok(all.length > 3);
  for (const { members, pace } of all) {
    const [below, above] = members;
    assert.equal(below.act, "shoulders");
    assert.equal(above.act, "high");
    assert.ok(
      above.as === "child" &&
        above.size <= 0.7 &&
        above.side === 0 &&
        above.back === 0 &&
        pace < (SLOWED.shoulders ?? 0),
    );
  }
  assert.ok(many(false, 12).every((p) => !p.members.some((m) => m.act === "high") || p.members[0].act === "shoulders"));
});
test("students wear headphones, some of them, and nobody does in the 1890s", () => {
  let t = 0.137,
    some = 0,
    all = 0;
  const chance = () => (t = (t * 7.31 + 0.1713) % 1);
  for (let k = 0; k < 600; k += 1) {
    const [m] = party(false, { hour: 12, chill: 0.2, rain: 0, of: "students" }, chance).members;
    all += 1;
    some += Number(m.ears ?? false);
    assert.ok(
      !party(false, { hour: 12, chill: 0.2, rain: 0, of: "students", past: true }, chance).members.some((o) => o.ears),
    );
  }
  assert.ok(some > all * 0.08 && some < all * 0.5, `${some} of ${all}`);
});
