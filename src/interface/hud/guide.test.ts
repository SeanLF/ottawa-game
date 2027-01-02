import assert from "node:assert/strict";
import { test } from "node:test";
import type { Way } from "../../base/contracts/hint.ts";
import { controlSets, resolve } from "../../base/controls/bindings.ts";
import sets from "../../base/controls/sets.json" with { type: "json" };
import { type Told, tell } from "../../base/core/input-device-notice.ts";
import {
  all,
  type Counts,
  calm,
  type Facts,
  fresh,
  hintOf,
  lessons,
  type Memory,
  needs,
  next,
  partsOf,
  patience,
  restored,
  type Situation,
  saved,
  skipped,
  slips,
  type Who,
} from "./guide.ts";

const DT = 0.1,
  everyone: Who[] = ["mouse", "touch", "pad"];
interface Does {
  who?: Who;
  did?: Partial<Counts>;
  when?: Situation[];
  idle?: boolean;
  trouble?: boolean;
}
const pass = (
  m: Memory,
  seconds: number,
  { who = "pad", did = {}, when = ["foot"], idle = !Object.keys(did).length, trouble }: Does = {},
  seen: string[] = [],
): Memory => {
  for (let k = 0; k < Math.round(seconds / DT); k += 1) {
    const f: Facts = {
      dt: DT,
      who,
      did: Object.fromEntries(Object.entries(did).map(([c, v]) => [c, v * DT])),
      active: !idle,
      when,
      trouble,
    };
    m = next(m, f);
    const id = hintOf(m, who)?.id;
    if (id && seen.at(-1) !== id) seen.push(id);
  }
  return m;
};
const looks = { did: { turned: 1 } },
  walks = { did: { walked: 3 } };
const at = (m: Memory, who: Who = "pad") => hintOf(m, who)?.id ?? null;

test("a power user sees one small line with where the controls are, and then nothing", () => {
  const seen: string[] = [];
  let m = pass(fresh(), 3, { did: { turned: 1, walked: 4, jumped: 0.5 } }, seen);
  assert.equal(hintOf(m, "pad")?.small, true);
  m = pass(m, 60, { did: { turned: 0.4, walked: 1 } }, seen);
  assert.deepEqual(seen, ["all"]);
  assert.equal(calm(m, "pad"), false);
  pass(m, 60, { who: "mouse" }, seen);
  assert.deepEqual(seen, ["all"]);
});
test("somebody who never held a controller is shown one thing after the other, each until he did it", () => {
  const seen: string[] = [];
  let m = pass(fresh(), 2, {}, seen);
  assert.equal(at(m), null);
  m = pass(m, 2, {}, seen);
  assert.equal(at(m), "look");
  m = pass(m, 1, looks, seen);
  assert.equal(hintOf(m, "pad")?.yes, true);
  m = pass(m, 4, {}, seen);
  assert.equal(at(m), "walk");
  m = pass(pass(m, 2, walks, seen), 3, {}, seen);
  assert.equal(at(m), "ride");
  m = pass(pass(m, 0.5, { did: { mounted: 3 }, when: ["riding"] }, seen), 3, { when: ["riding"] }, seen);
  assert.equal(at(m), "steer");
  m = pass(m, 12, { did: { ridden: 5 }, when: ["riding"] }, seen);
  assert.deepEqual(seen, ["look", "walk", "ride", "steer", "all"]);
  assert.equal(calm(m, "pad"), false);
});
test("what he already does is ticked off without a word", () => {
  const seen: string[] = [],
    m = pass(pass(fresh(), 2, walks, seen), 5, { idle: true }, seen);
  assert.deepEqual(m.known, ["pad walk"]);
  assert.deepEqual(seen, ["look"]);
});
test("another device in the middle changes the drawing and the words in the same frame, and keeps the step", () => {
  const m = pass(pass(pass(fresh(), 4), 1, looks), 4);
  assert.equal(at(m), "walk");
  const pad = hintOf(m, "pad"),
    keys = next(m, { dt: DT, who: "mouse", did: {}, active: true, when: ["foot"] });
  assert.equal(at(keys, "mouse"), "walk");
  assert.notEqual(hintOf(keys, "mouse")?.says, pad?.says);
  assert.deepEqual(hintOf(keys, "mouse")?.way?.action, "walk");
});
test("what the hands learnt on the keyboard they still learn on the controller", () => {
  const m = pass(pass(fresh(), 1, { ...looks, who: "mouse" }), 5, { who: "pad" });
  assert.equal(at(m), "look");
});
test("a step this device cannot do is left out", () => {
  let m = pass(pass(pass(pass(fresh(), 4, { who: "touch" }), 1, { ...looks, who: "touch" }), 4, { who: "touch" }), 2, {
    ...walks,
    who: "touch",
  });
  m = pass(m, 4, { who: "touch" });
  assert.equal(at(m, "touch"), "all");
});
test("somebody who does nothing keeps the picture, which gets slower and says more", () => {
  const m = pass(fresh(), 5),
    first = hintOf(m, "pad"),
    later = hintOf(pass(m, 60), "pad");
  assert.equal(first?.slow, false);
  assert.equal(later?.id, "look");
  assert.equal(later?.slow, true);
  assert.notEqual(later?.says, first?.says);
});
test("somebody who is busy with something else is asked twice at most", () => {
  const m = pass(fresh(), 900, { did: { jumped: 0.001 } });
  assert.deepEqual([m.told["pad look"], m.told["pad walk"], at(m)], [2, 2, null]);
});
test("three usual mistakes get their own words, and right is right again", () => {
  for (const [when, id] of [
    ["one hand", "one hand"],
    ["sky", "sky"],
    ["wall", "wall"],
  ] as const) {
    let m = pass(fresh(), 3, { did: { walked: 0.1 }, when: ["foot", when] });
    assert.equal(at(m), id);
    m = pass(m, 0.2, { idle: true });
    assert.equal(hintOf(m, "pad")?.yes, true);
  }
  assert.equal(at(pass(fresh({ quick: true }), 5, { when: ["foot", "sky"] })), null);
  assert.notEqual(at(pass(fresh({ known: ["pad look"] }), 5, { when: ["foot", "one hand"], idle: false })), "one hand");
});
test("what the city asks of him comes when he is there, twice at most, and never again once he did it", () => {
  const start = fresh({ known: lessons.map((l) => `pad ${l.id}`), told: { all: 1 } }),
    flying: Does = { when: ["air"], idle: false },
    seen: string[] = [];
  let m = start;
  for (let k = 0; k < 5; k += 1) m = pass(pass(m, 20, flying, seen), 5, { when: [] }, seen);
  assert.equal(m.told.air, 2);
  m = pass(pass(start, 2, flying), 2, { when: ["air"], did: { sunk: 3 } });
  assert.ok(m.known.includes("air"));
  assert.equal(at(pass(m, 30, flying)), null);
});
test("being hunted cannot wait for a lesson to end", () => {
  const m = pass(fresh(), 4);
  assert.equal(at(m), "look");
  assert.equal(at(pass(m, 0.2, { when: ["foot", "hunted"] })), "hunted");
});
test("what the city offers itself becomes a picture for a beginner and stays a small line for everybody else", () => {
  const offers: Does = { when: ["foot", "offer"] },
    offer = { action: "arms", says: "Take the bike" };
  assert.equal(
    hintOf(pass(fresh({ known: lessons.map((l) => `pad ${l.id}`), told: { all: 1 } }), 3, offers), "pad", offer)?.title,
    "Take the bike",
  );
  assert.equal(at(pass(fresh({ quick: true }), 3, offers)), null);
  assert.equal(at(pass(fresh(), 2.5, offers)), null);
});
test("one press ends the lessons for good, and what he skips in the city does not come back", () => {
  const m = pass(skipped(pass(fresh(), 4)), 60);
  assert.equal(m.told["pad walk"], undefined);
  assert.equal(calm(m, "pad"), false);
  assert.ok(skipped(pass(fresh({ quick: true }), 2, { when: ["air"], idle: false })).known.includes("air"));
});
test("asked for again, everything is shown from the start, whoever he is", () => {
  const seen: string[] = [];
  let m = fresh({ asked: true });
  m = pass(m, 20, { did: { turned: 1, walked: 3, jumped: 1 } }, seen);
  assert.deepEqual(seen.slice(0, 3), ["look", "walk", "ride"]);
  assert.equal(hintOf(m, "pad")?.small, false);
});
test("nothing hits him while he learns, unless he starts it, and not for ever", () => {
  const m = pass(fresh(), 4);
  assert.equal(calm(m, "pad"), true);
  assert.equal(calm(pass(m, 0.1, { trouble: true }), "pad"), false);
  assert.equal(calm(pass(m, patience.calm), "pad"), false);
});
test("what he knows is there again after a reload, and whoever finished the old guide is left alone", () => {
  const m = pass(pass(fresh(), 4), 1, looks);
  assert.deepEqual(restored(saved(m)).known, ["pad look"]);
  assert.equal(restored(JSON.stringify(["look", "walk", "go", "fly", "swap", "world", "find"])).quick, true);
  assert.equal(restored(JSON.stringify(["look"])).quick, false);
  assert.deepEqual(restored("{"), fresh());
});
test("every control a hint draws or names exists on that device", () => {
  const known = resolve(controlSets.parse(sets), "base"),
    has = (who: Who, action: string) =>
      known.some((c) => c.action === action && (who === "pad" ? c.gamepad : c.keyboard).length);
  const every: [Who, Way][] = [...lessons, ...slips, ...needs].flatMap((r) => Object.entries(r.ways) as [Who, Way][]);
  for (const [who, way] of every) {
    if (way.action) assert.ok(who !== "touch" && has(who, way.action), `${way.action} for ${who}`);
    for (const says of [way.says, way.slow ?? ""])
      for (const p of partsOf(says))
        if (p.kind === "action" && p.name !== "offer")
          assert.ok(who !== "touch" && has(who, p.name), `${p.name} for ${who}`);
  }
  for (const who of everyone)
    for (const p of partsOf(all.says[who]))
      if (p.kind === "action") assert.ok(has(who, p.name), `${p.name} for ${who}`);
});
test("a sentence is cut into words and controls, with one side of a stick when it asks for it", () => {
  assert.deepEqual(partsOf("Hold {walk.up} to go"), [
    { kind: "text", name: "Hold " },
    { kind: "action", name: "walk", side: "+y" },
    { kind: "text", name: " to go" },
  ]);
  assert.deepEqual(partsOf("{jump}"), [{ kind: "action", name: "jump" }]);
});
test("a device is named when it changes, once a minute at most, and never while typing", () => {
  let told: Told = { last: "mouse", when: {} },
    says = false;
  const use = (device: string, at: number, typing = false) => {
    [told, says] = tell(told, device, at, typing);
    return says;
  };
  assert.equal(use("mouse", 0), false);
  assert.equal(use("xbox", 1000), true);
  assert.equal(use("xbox", 2000), false);
  assert.equal(use("mouse", 3000), true);
  assert.equal(use("xbox", 4000), false);
  assert.equal(use("mouse", 70_000, true), false);
  assert.equal(use("xbox", 71_000), true);
});
