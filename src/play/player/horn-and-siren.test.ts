import assert from "node:assert/strict";
import { test } from "node:test";
import { controlSets, resolve } from "../../base/controls/bindings.ts";
import sets from "../../base/controls/sets.json" with { type: "json" };
import { ahead, calls, complains, numbers, type Press, pressed } from "./horn-and-siren.ts";
import rides from "./rides.json" with { type: "json" };

test("every ride has a signal", () => {
  for (const ride of Object.keys(rides)) if (ride !== "walk") assert.ok(calls[ride], ride);
});
test("only those on the way ahead step aside", () => {
  const me = { x: 0, y: 0, face: Math.PI / 2 };
  assert.deepEqual(
    [
      { x: 0, y: 10 },
      { x: 1.5, y: 10 },
      { x: 4, y: 10 },
      { x: 0, y: -3 },
      { x: 0, y: 60 },
    ].map((p) => ahead(me, p, 34)),
    [true, true, false, false, false],
  );
});
test("somebody complains when he does not stop, and not about a signal now and then", () => {
  let had: number[] = [],
    calls2 = 0;
  for (let t = 0; t < numbers.many; t += 1) {
    const r = complains(had, t);
    had = r.had;
    calls2 += Number(r.now);
  }
  assert.equal(calls2, 1);
  had = [];
  for (let t = 0; t < 200; t += numbers.within / 2) {
    const r = complains(had, t);
    had = r.had;
    assert.equal(r.now, false);
  }
});
test("a short press gives one signal when it ends, a long one once while it lasts", () => {
  const run = (long: number) => {
    const out: string[] = [];
    let was: Press = null;
    for (let t = 0; t < 2; t += 0.05) {
      const { now, does } = pressed(was, t < long, t);
      was = now;
      if (does) out.push(does);
    }
    return out;
  };
  assert.deepEqual(run(0.15), ["short"]);
  assert.deepEqual(run(1.2), ["long"]);
});
test("on a ride the left stick gives the signal and no longer makes him run", () => {
  const all = controlSets.parse(sets),
    on = resolve(all, "base", ["riding"]),
    foot = resolve(all, "base"),
    who = (list: typeof on, key: string) =>
      list.filter((c) => [...c.gamepad, ...c.keyboard].some((k) => k === key)).map((c) => c.action);
  assert.deepEqual(who(on, "Gamepad_LeftThumbstick"), ["signal"]);
  assert.deepEqual(who(on, "KeyG"), ["signal"]);
  assert.deepEqual(who(foot, "Gamepad_LeftThumbstick"), ["hurry"]);
  assert.deepEqual(who(foot, "KeyG"), ["moves"]);
});
