import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { fieldsOf } from "../../interface/hud/fields.ts";
import { ready } from "../../play/character/appearance-recipe.ts";
import table from "../../play/games/games.json" with { type: "json" };
import { gameOf, restored, shape } from "./world-state-schema.ts";

const left = {
  style: "solarpunk",
  now: false,
  month: 2,
  hour: 20.5,
  camera: "shoulder",
  ride: "dogsled",
  mounties: false,
  crime: false,
  vibration: false,
  who: "Female_Adult_08",
};

test("a reload brings back month, hour, view, vehicle and the switches", () => {
  const { layers: _, game: __, fly: ___, ...now } = restored(left, {});
  assert.deepEqual(now, { weather: "usual", ...left, who: ready(left.who) });
});
test("every setting has a control but who he is, which has a page of its own", () => {
  const all = fieldsOf(z.toJSONSchema(shape, { io: "input" }), {}, ["/who"]).map((f) => f.path);
  assert.ok(all.includes("/ride") && !all.some((p) => p.startsWith("/who")));
});
test("the vibration and the Mounties are on until he turns them off", () => {
  const { vibration, mounties } = restored({}, {});
  assert.ok(vibration && mounties);
});
test("a saved word the page no longer knows does not cost him the rest", () => {
  const now = restored({ ...left, ride: "rocket" }, {});
  assert.deepEqual([now.month, now.hour, now.ride], [2, 20.5, "walk"]);
});
test("the address wins over what was saved, but only in what it names", () => {
  const now = restored(left, { month: 10 });
  assert.deepEqual([now.month, now.hour], [10, 20.5]);
});
test("nothing saved gives a July morning on foot", () => assert.deepEqual(restored({}, {}), shape.parse({})));
test("every game has a row of what it changes, and none changes nothing", () => {
  for (const id of Object.keys(table)) assert.ok(gameOf(id as keyof typeof table), id);
  const none = gameOf("none");
  assert.deepEqual(none, { mood: "calm", clock: "city", resumes: true, hands: "all", findsGuns: false, needs: [] });
  assert.ok(Object.isFrozen(none) && Object.isFrozen(none.needs));
});
