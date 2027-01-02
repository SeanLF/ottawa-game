import assert from "node:assert/strict";
import { test } from "node:test";
import { GRAVE } from "../police/war-memorial.ts";
import { clear, type Him, type Hunt, hit, hunter, hunts, NONE } from "./helicopter-ai.ts";

const DT = 1 / 30,
  FIELD = { top: () => 70, open: () => true },
  HIM: Him = { x: 3000, y: 3000, z: 70, leaves: 3, covered: false, seen: 1 };
const runs = (
  hunt: Hunt,
  him: (t: number) => Partial<Him>,
  from: number,
  to: number,
  city: { top: (x: number, y: number) => number; open: (x: number, y: number) => boolean } = FIELD,
): {
  hunt: Hunt;
  seen: number | null;
  came: number | null;
  each: { t: number; hunt: Hunt; sees: boolean; him: Him }[];
} => {
  let seen: number | null = null,
    came: number | null = null;
  const each = [];
  for (let t = from; t < to; t += DT) {
    const is = { ...HIM, ...him(t) },
      got = hunts(hunt, is, city, t, DT, () => 0.3);
    hunt = got.hunt;
    if (got.sees) seen ??= t;
    if (got.came) came ??= t;
    each.push({ t, hunt, sees: got.sees, him: is });
  }
  return { hunt, seen, came, each };
};
test("with three leaves it is over him after about 35 seconds, and with two it never comes", () => {
  const { seen, came } = runs(NONE, () => ({}), 0, 60);
  assert.ok(came !== null && came > 28 && came < 42, String(came));
  assert.ok(seen !== null && seen <= came + 1);
  assert.equal(runs(NONE, () => ({ leaves: 2 }), 0, 90).hunt.heli, null);
});
test("it circles 70 to 90 metres over the roofs, near enough to see him, and follows a car", () => {
  const { each } = runs(NONE, (t) => ({ x: 3000 + Math.max(0, t - 60) * 25 }), 0, 120);
  for (const {
    t,
    hunt: { heli },
    him,
  } of each.filter((e) => e.t > 50)) {
    assert.ok(heli && heli.z - 70 > hunter.low - 6 && heli.z - 70 < hunter.high + 6, `${t}: ${heli?.z}`);
    assert.ok(Math.hypot(heli.x - him.x, heli.y - him.y) < 200, `${t}`);
  }
  assert.ok(each.filter((e) => e.t > 50).every((e) => e.sees));
});
test("a roof over him, a hall and a tall house between them hide him", () => {
  const there = runs(NONE, () => ({}), 0, 60).hunt,
    under = runs(there, () => ({ covered: true }), 60, 75);
  assert.ok(under.each.at(-1)?.sees === false && under.hunt.heli?.does === "circles");
  assert.equal(
    clear({ x: 60, y: 0, z: 150 }, { x: 0, y: 0, z: 70 }, (x) => (x > 5 && x < 15 ? 120 : 70)),
    false,
  );
  assert.equal(
    clear({ x: 60, y: 0, z: 150 }, { x: 0, y: 0, z: 70 }, () => 70),
    true,
  );
});
test("it never comes near the War Memorial", () => {
  const { each } = runs(NONE, () => ({ x: GRAVE.x + 48, y: GRAVE.y }), 0, 90);
  assert.ok(each.some((e) => e.sees));
  for (const {
    hunt: { heli },
  } of each)
    if (heli) assert.ok(Math.hypot(heli.x - GRAVE.x, heli.y - GRAVE.y) >= 70);
});
test("hit often enough it turns away from him, lands and stays, and another one comes only much later", () => {
  let { hunt } = runs(NONE, () => ({}), 0, 60);
  for (let k = 1; k < hunter.hits; k += 1) {
    hunt = hit(hunt, HIM, FIELD, 60);
    assert.notEqual(hunt.heli?.does, "hurt");
  }
  hunt = hit(hunt, HIM, FIELD, 60);
  assert.equal(hunt.heli?.does, "hurt");
  const after = runs(hunt, () => ({}), 60, 130),
    { heli } = after.hunt;
  assert.ok(
    heli?.does === "landed" && heli.z === 70 && Math.hypot(heli.x - HIM.x, heli.y - HIM.y) > hunter.lands[0] - 10,
  );
  assert.ok(after.each.every((e) => !e.sees));
  const far = runs(after.hunt, () => ({ x: 9000 }), 130, 130 + hunter.stays + 60);
  assert.equal(far.hunt.heli, null);
});
test("nowhere to land, it flies out of sight", () => {
  const { hunt } = runs(NONE, () => ({}), 0, 60),
    hurt = [1, 2, 3].reduce((h) => hit(h, HIM, { open: () => false }, 60), hunt);
  assert.equal(runs(hurt, () => ({}), 60, 160, { ...FIELD, open: () => false }).hunt.heli, null);
});
test("once they have lost him it goes home", () => {
  const there = runs(NONE, () => ({}), 0, 60).hunt,
    gone = runs(there, () => ({ leaves: 0 }), 60, 120);
  assert.equal(gone.hunt.heli, null);
});
