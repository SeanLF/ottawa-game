import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { useOf } from "../../place/street/daily-schedule/door-traffic.ts";
import { taps } from "../../place/street/sitting/seat-registry.ts";
import feats from "../achievements/feats.json" with { type: "json" };
import heckles from "../achievements/heckles.json" with { type: "json" };
import { gives } from "../police/law.ts";
import { GRAVE } from "../police/war-memorial.ts";
import {
  aims,
  before,
  drifts,
  drinks,
  eats,
  filled,
  type Glass,
  late,
  lateBy,
  leans,
  oldBar,
  passed,
  pours,
  SOBER,
  softens,
  stumbles,
  table,
} from "./rules.ts";

const sets = readFileSync(new URL("../../base/controls/sets.json", import.meta.url), "utf8"),
  after = (n: number, t = 0): Glass => Array.from({ length: n }).reduce<Glass>((g) => drinks(g, t), SOBER),
  times = Array.from({ length: 200 }, (_, k) => k * 0.37);

test("one drink wears off a minute, and a new one does not begin the minute again", () => {
  assert.equal(after(9).had, 5);
  const three = after(3, 100);
  assert.deepEqual(
    [159, 161, 221, 281, 9999].map((t) => passed(three, t).had),
    [3, 2, 1, 0, 0],
  );
  assert.equal(passed(drinks(three, 159), 161).had, 3);
  assert.equal(passed(passed(three, 161), 219).had, 2);
});
test("water or food takes one off at once and never less than none", () => {
  assert.equal(eats(after(3), 1).had, 2);
  assert.deepEqual(eats(after(1), 1), SOBER);
  assert.deepEqual(eats(SOBER, 1), SOBER);
});
test("the first drink changes nothing but the line; each step begins where it should and grows", () => {
  const most = (f: (had: number, t: number) => number, had: number): number =>
    Math.max(...times.map((t) => Math.abs(f(had, t))));
  for (const had of [0, 1]) {
    assert.equal(most(drifts, had), 0);
    assert.deepEqual(aims(had, 3).map(Math.abs), [0, 0]);
    assert.equal(lateBy(had), 0);
  }
  assert.ok(most(drifts, 2) > 0.05 && most(drifts, 2) < 0.12 && most(drifts, 4) > most(drifts, 2));
  assert.deepEqual(
    [2, 3, 4].map(lateBy).map((s) => Number(s.toFixed(2))),
    [0.3, 0.45, 0.6],
  );
  assert.equal(softens(2), 0);
  assert.ok(softens(3) > 0 && softens(4) > softens(3) && softens(5) <= 1);
  assert.equal(most(leans, 2), 0);
  assert.ok(most(leans, 5) < 0.06);
  assert.equal(stumbles(3, 10, 0.5), Infinity);
  assert.ok(stumbles(4, 10, 0) > 15 && stumbles(4, 10, 1) < 30);
});
test("his hands are late by the time the drinks take, and at once right again when he is sober", () => {
  let line: Parameters<typeof late>[0] = [];
  const got: number[] = [];
  for (let k = 0; k <= 60; k += 1) {
    const next = late(line, k / 60, k >= 30 ? 1 : 0, 0.3);
    line = next.line;
    got.push(next.side);
  }
  assert.equal(got.indexOf(1), 48);
  assert.ok(line.length < 25);
  assert.deepEqual(late(line, 1.1, -1, 0), { line: [], side: -1 });
});
test("bars pour until two at night", () => {
  assert.deepEqual([3, 10.9, 11, 20, 23.9, 0, 1.9, 2].map(pours), [false, false, true, true, true, true, true, false]);
});
test("he buys before the front, looking at it, and not behind it, beside it or far off", () => {
  const front = [0, 0, 10, 0] as const,
    look = Math.PI / 2;
  assert.ok(before(front, { x: 5, y: -1.6, look }) < 2);
  assert.equal(before(front, { x: 5, y: -1.6, look: -look }), Infinity);
  assert.equal(before(front, { x: 5, y: 1.6, look: -look }), Infinity);
  assert.equal(before(front, { x: 5, y: -6, look }), Infinity);
  assert.equal(before(front, { x: 16, y: -1.6, look }), Infinity);
});
test("a bar, a pub and a lounge pour, a juice bar and a temperance hotel do not", () => {
  assert.deepEqual(["food_and_drink/bar", "food_and_drink/pub", "food_and_drink/lounge"].map(useOf), [
    "night",
    "night",
    "night",
  ]);
  assert.notEqual(useOf("food_and_drink/juice_bar"), "night");
  assert.ok(oldBar("McKay  Oyster Rooms", "1890/1890 eating"));
  assert.ok(!oldBar("Temperance Hotel", "1890/1890 eating") && !oldBar("Butcher", "1890/1890 butcher"));
});
test("what the hand button tries has its row among the controls", () => {
  for (const one of taps({ now: false, seated: false })) assert.ok(sets.includes(`"action": "${one}"`), one);
});
test("no bar pours near the War Memorial", () => {
  assert.ok(table.memorial > GRAVE.far * 2);
});
test("driving after drinks costs a thousand dollars and nothing in the texts praises it", () => {
  assert.equal(gives.impaired.fine, 1000);
  assert.equal(gives.impaired.charge, table.says.stopped.title);
  assert.equal(table.drives.bars, 180);
  assert.ok(!/drunk|impaired|tipsy|bartender/i.test(JSON.stringify([feats, heckles])));
});
test("every city has its drink, every step its line, and no gap stays open", () => {
  assert.equal(Object.keys(table.pours).length, 4);
  assert.equal(table.says.felt.length, table.most);
  assert.equal(filled(table.says.buy, { drink: "beer", price: "$9" }), "Buy a beer, $9");
  for (const s of ["mug.fill", "drop.fill", "jacket.fill", "steeringwheel", "tram.fill"])
    assert.ok(existsSync(new URL(`../../interface/hud/symbols/${s}.webp`, import.meta.url)), s);
});
