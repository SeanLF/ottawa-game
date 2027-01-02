import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import type { Sign } from "../../place/buildings/building-models/shop-signs.ts";
import { eveningOf, kindAt, type When } from "./crowd-types.ts";
import { DOORED, fits, over, party, QUIET, ROWS } from "./habits.ts";
import { drag, KERB, MADE, nightly } from "./nightlife-animations.ts";
import { edgeOf, nooksOf } from "./nooks.ts";
import { person } from "./person.fixture.ts";
import { heeds, isBedded, isLow } from "./unhoused.ts";

const MARKET: [number, number] = [360, 760],
  ELGIN: [number, number] = [550, -400],
  BANK: [number, number] = [86, -680],
  HILL: [number, number] = [-200, 370],
  FRIDAY = 5,
  rows = ROWS.filter((r) => r.of === "nightlife");
const share = ([x, y]: [number, number], weekday: number, hour: number, more: Partial<When> = {}): number =>
  Array.from({ length: 200 }, (_, k) =>
    kindAt(x, y, { month: 10, hour, kind: "work", past: false, evening: eveningOf(weekday, hour), ...more }, k / 200),
  ).filter((k) => k === "nightlife").length / 200;
test("on Thursday, Friday and Saturday evenings people go out in the Market, on Elgin and on Bank, until after three, and nowhere else", () => {
  for (const at of [MARKET, ELGIN, BANK]) {
    for (const day of [4, 5, 6]) assert.ok(share(at, day, 23) > 0.5);
    for (const day of [0, 1, 2, 3]) assert.equal(share(at, day, 23), 0);
  }
  assert.ok(
    share(MARKET, 0, 1) > 0.5 && share(MARKET, FRIDAY, 1) > 0.5,
    "one o'clock on Sunday is still the night of Saturday",
  );
  assert.equal(share(MARKET, 4, 1), 0, "one o'clock on Thursday is the night of Wednesday");
  assert.equal(share(MARKET, FRIDAY, 15), 0);
  assert.equal(share(MARKET, 6, 4), 0);
  assert.equal(share(HILL, FRIDAY, 23), 0);
  for (const style of ["old", "solarpunk"]) assert.equal(share(MARKET, FRIDAY, 23, { style }), 0);
});
test("only grown people go out, two to six of them", () => {
  for (const r of rows) {
    assert.ok(
      r.who.every((w) => w.as === "night" || w.as === "suit"),
      r.id,
    );
    if (!r.by) assert.ok(r.who.length >= 2 && r.who.length <= 6, r.id);
  }
});
test("nobody sways before midnight, and whoever has to be held up or sits on the kerb has a friend and is no joke", () => {
  const drunk = rows.filter((r) => r.who.some((w) => /^(sways|leans|slumps)/.test(w.act ?? "")));
  assert.ok(drunk.length >= 4);
  for (const r of drunk) {
    for (const hour of [21, 22.5, 23.9]) assert.ok(!fits(r, { hour, chill: 0, rain: 0, of: "nightlife" }), r.id);
    assert.ok(r.who.length > 1);
    if (r.who.some((w) => w.act === "leans" || w.act === "slumps")) assert.ok(QUIET.has(r.id));
  }
});
test("the queue is gone before the bars shut at two, those outside go then, and food is sold until half past three", () => {
  for (const r of rows.filter((q) => q.by === "queue")) {
    assert.equal(r.who[0].act, "guards");
    assert.ok(!over(r.id, 23) && !over(r.id, 1.5) && over(r.id, 2));
  }
  assert.ok(
    !over("smoking outside", 1.9) &&
      over("smoking outside", 2.2) &&
      !over("line at the window", 3.4) &&
      over("line at the window", 3.6) &&
      !over("talk of two", 3),
  );
  let t = 0.31;
  const chance = (): number => (t = (t * 7.31 + 0.1713) % 1);
  for (let k = 0; k < 300; k += 1)
    assert.equal(party(true, { hour: 23, chill: 0, rain: 0, of: "nightlife", door: true }, chance).by, undefined);
  assert.ok(DOORED.has("nightlife") && !DOORED.has("unhoused"));
});
test("clubs and well liked bars have a queue at the door, kebab shops have a line at the window, and the kerb is where the street begins", () => {
  const sign = (name: string, sort: string): Sign => [0, 0, 8, 0, 0, 8, name, sort],
    club = nooksOf([sign("Club", "arts_and_entertainment/dance_club")], "queue"),
    food = nooksOf(
      [sign("Shawarma", "food_and_drink/restaurant"), sign("Bistro", "food_and_drink/restaurant")],
      "window",
    );
  assert.equal(club.length, 1);
  assert.equal(food.length, 1);
  assert.ok(
    Math.sin(club[0].face) * club[0].y > 0 && Math.sin(food[0].face) * food[0].y < 0,
    "one looks at the street, the other at the counter",
  );
  const [hatch] = nooksOf([sign("BeaverTails", "")], "hatch");
  assert.ok(hatch.y < 0 && Math.sin(hatch.face) > 0.9, "the first in the line looks into the hatch");
  const bars = Array.from({ length: 300 }, (_, k) => sign(`Bar ${k}`, "food_and_drink/bar")),
    many = nooksOf(bars, "queue").length;
  assert.ok(many > 30 && many < 150, `${many}`);
  const edge = edgeOf(club[0], (_, y) => y < -4);
  assert.ok(edge && edge.y > -4 && edge.y < -3.6);
  assert.equal(
    edgeOf(club[0], () => false),
    null,
  );
});
test("whoever sits on the kerb stays, has no sleeping bag, and lies down when he is hit", () => {
  for (const act of Object.keys(KERB)) {
    assert.ok(isLow(act) && !isBedded(act));
    assert.equal(heeds(act, true, { act: "jog", pace: 3 }), null);
    assert.equal(heeds(act, true, { act: "struck", lies: true })?.act, "holds");
  }
});
test("hands meet the mouth when he smokes, and the seat is on the ground on the kerb", () => {
  for (const tall of [1.6, 1.85]) {
    const { pose, of } = nightly(person(tall)),
      up = Array.from({ length: MADE.smokes.frames }, (_, k) => k).filter((k) => drag(k / MADE.smokes.frames) > 0.99);
    assert.ok(up.length > 6 && up.length < 40);
    for (const k of up) {
      const { at } = pose("smokes", k);
      const tips = at[of("hand_r")].clone().add(new Vector3(0.45, 0.85, -0.2).setLength(0.14)),
        mouth = at[of("head")].clone().add(new Vector3(0, 0.04, 0.11));
      assert.ok(tips.distanceTo(mouth) < 0.1, `${tips.distanceTo(mouth)}`);
    }
    for (const act of ["slumps", "minds"] as const) {
      const { at } = pose(act, 0);
      assert.ok(
        at[of("pelvis")].y < 0.16 && at[of("calf_l")].y > 0.3 && at[of("foot_l")].y > 0.04 && at[of("head")].y > 0.45,
        act,
      );
    }
  }
});
test("somebody queues at the hut of BeaverTails by day, nobody by night, in the 1890s or three streets away", () => {
  const at = (x: number, y: number, hour: number, was = false) =>
      Array.from({ length: 200 }, (_, k) => kindAt(x, y, { month: 1, hour, kind: "work", past: was }, k / 200)).filter(
        (of) => of === "snackers",
      ).length,
    [line] = ROWS.filter((r) => r.by === "hatch");
  assert.ok(at(400, 735, 15) > 30);
  assert.deepEqual([at(400, 735, 23), at(400, 735, 15, true), at(560, 800, 15)], [0, 0, 0]);
  assert.ok(line.once && line.who.length === 4 && over(line.id, 21.5) && !over(line.id, 15));
});
