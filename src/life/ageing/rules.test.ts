import assert from "node:assert/strict";
import { test } from "node:test";
import { ready, recipe } from "../../play/character/appearance-recipe.ts";
import { balance, opened } from "../../play/money/rules.ts";
import type { Sheet } from "../../play/police/charges.ts";
import { asks, dims, type End, ended, termOf, titled } from "../../play/police/sentencing.ts";
import { aged, lived, passed, sentenced, served, table } from "./rules.ts";

const sheet = (...rows: [string, number][]): Sheet => new Map(rows) as Sheet,
  young = lived(null, "adult");
const cupboard = (has: Record<string, string>) => {
  const all = new Map(Object.entries(has));
  return {
    all,
    getItem: (k: string) => all.get(k) ?? null,
    setItem: (k: string, v: string) => {
      all.set(k, v);
    },
    removeItem: (k: string) => {
      all.delete(k);
    },
  };
};
test("a broken lamp costs money and no years, and twenty killings a whole life", () => {
  assert.equal(sentenced(sheet(["lamp", 9], ["speed", 3]), young), null);
  assert.deepEqual(sentenced(sheet(["killed", 1]), young)?.jail, { years: 3, dies: false });
  assert.deepEqual(sentenced(sheet(["killed", 20]), young)?.jail, { years: table.dies - young.age, dies: true });
  assert.equal(sentenced(sheet(["killed", 10]), young)?.jail.dies, false);
});
test("one accident with a car is a night in jail, and running people over again and again is years", () => {
  assert.equal(sentenced(sheet(["ran", 1]), young), null);
  assert.deepEqual(sentenced(sheet(["ran", 7]), young), {
    sorry: { years: 4, dies: false },
    jail: { years: 5, dies: false },
  });
});
test("an old person has fewer years to give, and sorry is always shorter or the same", () => {
  assert.equal(sentenced(sheet(["killed", 7]), lived(null, "older"))?.jail.dies, true);
  for (let k = 1; k < 30; k += 1) {
    const both = sentenced(sheet(["shot", k]), young);
    assert.ok(both && both.sorry.years <= both.jail.years && both.sorry.years > 0);
  }
});
test("the War Memorial and the airliner are not played with", () => {
  for (const what of ["memorial", "jet"]) assert.equal(sentenced(sheet(["killed", 20], [what, 1]), young), null);
});
test("years add up from arrest to arrest, and another age chosen by hand starts at its own years", () => {
  const twice = served(served(young, 10), 5),
    text = JSON.stringify(twice);
  assert.deepEqual(twice, { age: 40, inside: 15, arrests: 2 });
  assert.deepEqual(lived(text, "adult"), twice);
  assert.equal(lived(text, "older").age, table.starts.older);
  assert.deepEqual(lived("nonsense", "adult"), young);
});
test("he comes out grey, then old, then with a cane, in the same clothes, and a child never ages", () => {
  const who = { ...ready("Male_Adult_08"), hairColour: "black" as const };
  assert.deepEqual(aged(who, 30), who);
  assert.deepEqual([aged(who, 52).age, aged(who, 52).hairColour], ["adult", "grey"]);
  const last = aged(who, 80);
  assert.deepEqual([last.age, last.hairColour, last.cane, last.top], ["older", "grey", true, who.top]);
  const child = recipe.parse({ ...who, age: "child" });
  assert.equal(aged(child, 80), child);
});
test("the family gets half and the cars, somebody new gets nothing, and the city stays as it was", () => {
  const has = {
    world: JSON.stringify({ crime: true, month: 2, ride: "car", who: ready("Male_Adult_08") }),
    purse: JSON.stringify({ entries: [{ id: "start", at: 1, sum: 1000, says: "x" }] }),
    skills: '{"points":{"running":80}}',
    garage: "a taxi",
    life: "{}",
    feats: "one",
  };
  const kin = cupboard(has),
    other = cupboard(has),
    poor = cupboard({ ...has, purse: JSON.stringify({ entries: [{ id: "start", at: 1, sum: -900, says: "x" }] }) });
  passed(kin, "inherit", 5);
  passed(other, "anew", 5);
  passed(poor, "inherit", 5);
  assert.deepEqual(
    [kin, other, poor].map((s) => balance(opened(s.getItem("purse")))),
    [500, 200, 200],
  );
  assert.deepEqual(
    [kin.getItem("garage"), other.getItem("garage"), kin.getItem("life"), other.getItem("feats")],
    ["a taxi", null, null, "one"],
  );
  assert.equal(JSON.parse(kin.getItem("skills") ?? "").points.running, 40);
  for (const s of [kin, other]) {
    const world = JSON.parse(s.getItem("world") ?? "");
    assert.deepEqual(
      [world.crime, world.month, world.ride, recipe.parse(world.who).age],
      [true, 2, undefined, "adult"],
    );
  }
});
test("the screen says how long, stays dark, and after his death waits for one of three answers", () => {
  const caught = (many: number): End => ({
      kind: "caught",
      since: 0,
      ride: "",
      terms: sentenced(sheet(["killed", many]), young),
    }),
    go = (was: End, t: number, answer: "sorry" | "jail" | null = null): End =>
      ended(was, { t, held: null, grips: 1, fell: false, answer });
  assert.deepEqual(
    asks(caught(3), 2).map((a) => a.note),
    ["7 years in jail. No guns for a while.", "9 years in jail. You keep your guns."],
  );
  const out = go(caught(3), 2, "sorry"),
    dead = go(caught(20), 2, "jail");
  assert.deepEqual([titled(go(out, 20)), termOf(out)?.years, dims(out, 3)], ["7 years later", 7, true]);
  assert.equal(go(out, 20)?.kind, "free");
  assert.equal(titled(dead), "Died at 85");
  assert.equal(go(dead, 500, "sorry"), dead);
  assert.deepEqual(
    asks(dead, 9).map((a) => a.action),
    ["return", "inherit", "anew"],
  );
});
