import assert from "node:assert/strict";
import { test } from "node:test";
import type { Sign } from "../../place/buildings/building-models/shop-signs.ts";
import { kindAt } from "./crowd-types.ts";
import { fits, QUIET, ROWS } from "./habits.ts";
import { nooksOf } from "./nooks.ts";
import { person } from "./person.fixture.ts";
import type { Order } from "./person.ts";
import { heeds, isHeld, isLow, LOW, resting, upright } from "./unhoused.ts";

const rows = ROWS.filter((r) => r.of === "unhoused"),
  runs: Order = { act: "jog", pace: 3, from: { x: 0, y: 0 } },
  hit: Order = { act: "struck", since: 2, lies: true };
test("nothing that happens to people without a home is a joke or an achievement, and there is one such party of each sort", () => {
  assert.ok(rows.length >= 5);
  for (const r of rows) assert.ok(QUIET.has(r.id) && r.once);
});
test("they are met at the Market and on Rideau Street by day and by night, and not in the 1890s", () => {
  const met = (x: number, y: number, hour: number, past = false): boolean =>
    Array.from({ length: 200 }, (_, k) => kindAt(x, y, { month: 12, hour, kind: "feast", past }, k / 200)).includes(
      "unhoused",
    );
  for (const [x, y] of [
    [360, 760],
    [450, 600],
  ])
    for (const hour of [3, 13, 23]) {
      assert.ok(met(x, y, hour));
      assert.ok(!met(x, y, hour, true));
    }
  assert.ok(!met(-200, 370, 13));
  const share = (hour: number): number =>
    Array.from({ length: 200 }, (_, k) =>
      kindAt(360, 760, { month: 12, hour, kind: "work", past: false }, k / 200),
    ).filter((k) => k === "unhoused").length / 200;
  assert.ok(share(2) > 0.4 && share(13) < 0.1, "at two at night hardly anybody else is out");
});
test("somebody sleeps at a door only when the shops are shut", () => {
  const out = (id: string, hour: number): boolean =>
    fits(rows.find((r) => r.id === id)!, { hour, chill: 1, rain: 0, of: "unhoused" });
  assert.ok(out("asleep at a shut door", 2) && !out("asleep at a shut door", 13));
  assert.ok(out("sitting at the wall", 13) && !out("sitting at the wall", 2));
});
test("whoever sits or sleeps on the ground does not jump up, and nobody lets go of a friend who cannot walk alone", () => {
  for (const act of Object.keys(LOW)) {
    assert.equal(heeds(act, false, runs), null);
    assert.deepEqual([heeds(act, false, hit)?.act, heeds(act, false, hit)?.lies], ["sleeps", true]);
  }
  assert.deepEqual(heeds("helps", false, runs), {
    ...runs,
    to: undefined,
    keep: undefined,
    gone: undefined,
    into: undefined,
    act: "helps",
  });
  assert.equal(heeds("leans", true, runs), null);
  assert.equal(heeds("helps", false, hit), hit);
  assert.equal(heeds("walk", false, runs), runs);
  for (const r of rows)
    for (const w of r.who)
      if (isLow(w.act ?? "") || isHeld(w.act ?? ""))
        assert.ok(upright(w.act ?? ""), "he stands on his own feet when a game begins");
});
test("the seat is on the ground, the head is up when he sits and low when he sleeps, and no hand or foot is under the floor", () => {
  for (const tall of [1.6, 1.85]) {
    const { pose, of } = resting(person(tall));
    for (const act of ["huddles", "sleeps"] as const)
      for (let k = 0; k < LOW[act].frames; k += 6) {
        const { at } = pose(act, k),
          head = at[of("head")];
        assert.ok(at[of("pelvis")].y < 0.16);
        assert.ok(act === "huddles" ? head.y > 0.6 && Math.abs(head.z) < 0.15 : head.y < 0.25 && head.z < -0.5);
        for (const name of [
          "calf_l",
          "calf_r",
          "foot_l",
          "foot_r",
          "hand_l",
          "hand_r",
          "lowerarm_l",
          "lowerarm_r",
          "neck_01",
        ])
          assert.ok(at[of(name)].y > 0.04, name);
      }
  }
});
test("a place at a wall has the wall behind it, is always the same, and lies before the door once the shop is shut", () => {
  const signs = Array.from({ length: 60 }, (_, k): Sign => [k * 10, 0, k * 10 + 8, 0, 3, 4, `shop ${k}`, "shop"]),
    day = nooksOf(signs, "wall"),
    night = nooksOf(signs, "shut");
  assert.ok(day.length > 5 && day.length < 22);
  assert.deepEqual(day, nooksOf(signs, "wall"));
  assert.equal(day.length, night.length);
  day.forEach((n, k) => {
    assert.ok(Math.abs(Math.abs(n.y) - 0.34) < 1e-9 && Math.sin(n.face) * n.y > 0);
    assert.ok(Math.abs((night[k].x % 10) - 4) < 1e-9 && Math.abs((n.x % 10) - 4) > 2);
  });
});
