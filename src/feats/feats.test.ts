import assert from "node:assert/strict";
import { test } from "node:test";
import { isDrawn } from "../chrome/open.ts";
import events from "../events/events.json" with { type: "json" };
import shows from "../events/shows.json" with { type: "json" };
import { HALLS } from "../inside/halls.ts";
import rides from "../player/rides.json" with { type: "json" };
import { restoredAs } from "../core/state.ts";
import table from "./feats.json" with { type: "json" };
import places from "./places.json" with { type: "json" };
import { both, far, type Feat, type Going, type Now, raise, row, shape } from "./rules.ts";

const feats = table.map((r) => row.parse(r)),
  none: Going = { kept: { won: {}, had: {}, told: [] }, times: {} },
  noon: Now = { t: 0, month: 7, hour: 12, city: "today" };
const make = (when: object): Feat =>
  row.parse({
    id: "one",
    group: "Games",
    symbol: "scope",
    title: "t",
    did: "d",
    line: "l",
    reward: "r",
    rare: "common",
    when,
  });
const run = (
  f: Feat,
  all: [what: Parameters<typeof raise>[2]["what"], kind?: string, much?: number, t?: number][],
  now = noon,
): number[] => {
  let going = none;
  return all.flatMap(([what, kind = "", much = 1, t = 0], k) => {
    const next = raise([f], going, { what, kind, much }, { ...now, t }, 1);
    going = next.going;
    return next.won.length ? [k] : [];
  });
};
const least = ({ when: w }: Feat): [Parameters<typeof raise>[2]["what"], string, number, number][] => {
  const names = w.kinds ?? Array.from({ length: w.different ?? 1 }, (_, k) => `${k}`),
    many = Math.max(w.count, w.different ?? 1);
  return Array.from({ length: many }, (_, k) => [
    w.event,
    names[k % names.length],
    Math.max(w.least ?? 1, (w.sum ?? 0) / many),
    0,
  ]);
};

test("every row can be won, at the last thing it asks for and not before", () => {
  for (const f of feats) {
    const all = least(f),
      now = {
        ...noon,
        hour: f.when.hours?.[0] ?? 12,
        month: f.when.months?.[0] ?? 7,
        city: f.when.cities?.[0] ?? ("today" as const),
      };
    assert.deepEqual(run(f, [...all, ...all], now), [all.length - 1], f.id);
  }
});
test("the menu says how far he is, unless it has to happen quickly", () => {
  const kept = { won: {}, told: [], had: { one: { n: 3, sum: 740.6, kinds: ["a", "b"] } } };
  assert.deepEqual(
    [
      { event: "caught", count: 5 },
      { event: "rode", sum: 1000 },
      { event: "place", different: 10 },
      { event: "ran", count: 5, within: 60 },
      { event: "caught" },
    ].map((w) => far(make(w), kept)),
    [
      { have: 3, of: 5, metres: false },
      { have: 740, of: 1000, metres: true },
      { have: 2, of: 10, metres: false },
      null,
      null,
    ],
  );
});
test("every row has its picture", () => {
  for (const f of feats) assert.ok(isDrawn(f.symbol), f.symbol);
});
test("nothing rewards aiming at a child", () => {
  for (const { id, when } of feats)
    if (["hit", "head", "cured"].includes(when.event)) {
      assert.ok(when.kinds, `${id} names what is hit`);
      assert.ok(!when.kinds.some((k) => /child|kid|boy|girl/.test(k)), id);
    }
});
test("the table names only places and rides that exist, and no two rows share a name", () => {
  const all = Object.entries(rides).filter(([id, row]) => id !== "walk" && !("found" in row)).length;
  for (const { id, when } of feats) {
    if (when.event === "attended")
      for (const k of when.kinds ?? [])
        assert.ok(
          [...shows.found, ...events].some((e) => e.id === k),
          `${id}: ${k}`,
        );
    if (when.event === "place")
      for (const k of when.kinds ?? [])
        assert.ok(
          places.some((p) => p.name === k),
          `${id}: ${k}`,
        );
    if (when.event === "room")
      for (const k of when.kinds ?? [])
        assert.ok(
          HALLS.some((h) => h.rooms.some((r) => `${r.name}, ${h.name}` === k)),
          `${id}: ${k}`,
        );
    if (when.event === "rode") for (const k of when.kinds ?? []) assert.ok(k in rides || k === "air", `${id}: ${k}`);
    if (when.event === "mounted") {
      assert.ok((when.different ?? 0) <= all, id);
      for (const k of when.kinds ?? []) assert.ok(k in rides, `${id}: ${k}`);
    }
  }
  /** The voice says twelve. Skates for the ice and for the street are one of them to it. */
  assert.equal(feats.find((f) => f.id === "every-ride")?.when.different, all - 1);
  assert.equal(feats.find((f) => f.id === "every-place")?.when.different, places.length);
  for (const key of ["id", "title"] as const) assert.equal(new Set(feats.map((f) => f[key])).size, feats.length);
});
test("within a time only what is recent counts", () => {
  const f = make({ event: "felt", kinds: ["tree"], count: 3, within: 10 });
  assert.deepEqual(
    run(f, [
      ["felt", "tree", 1, 0],
      ["felt", "tree", 1, 9],
      ["felt", "tree", 1, 12],
      ["felt", "wall", 1, 13],
      ["felt", "tree", 1, 14],
    ]),
    [4],
  );
});
test("what spoils it starts the count again", () => {
  assert.deepEqual(
    run(make({ event: "rode", sum: 100, unless: ["felt"] }), [
      ["rode", "bike", 60],
      ["felt", "wall"],
      ["rode", "bike", 60],
      ["rode", "bike", 60],
    ]),
    [3],
  );
});
test("a night goes over midnight", () => {
  const f = make({ event: "place", hours: [23, 5] });
  for (const [hour, won] of [
    [22, 0],
    [23, 1],
    [2, 1],
    [5, 0],
  ])
    assert.equal(run(f, [["place"]], { ...noon, hour }).length, won, `${hour}`);
});
test("two tabs do not take each other's achievements away", () => {
  const had = { n: 1, sum: 1, kinds: [] };
  assert.deepEqual(
    both(
      { won: { sky: 9, dog: 2 }, had: { note: had, link: had }, told: ["sky"] },
      { won: { sky: 5, note: 7 }, had: { roof: had }, told: ["note", "sky"] },
    ),
    { won: { sky: 5, dog: 2, note: 7 }, had: { link: had }, told: ["sky", "note"] },
  );
});
test("a saved list with a broken part keeps the rest", () => {
  assert.deepEqual(restoredAs(shape, { won: { sky: 5 }, had: "gone" }), { won: { sky: 5 }, had: {}, told: [] });
  assert.deepEqual(restoredAs(shape, {}), { won: {}, had: {}, told: [] });
});
test("one he already has is told once more in the new voice, and keeps its date", () => {
  const f = make({ event: "caught" }),
    e = { what: "caught" as const, kind: "", much: 1 };
  const first = raise([f], { kept: { won: { one: 5 }, had: {}, told: [] }, times: {} }, e, noon, 9),
    second = raise([f], first.going, e, noon, 12);
  assert.deepEqual([first.won.length, first.going.kept.won.one, second.won.length], [1, 5, 0]);
});
test("the one made for this city comes alone, the one for everywhere the next time", () => {
  const here = row.parse({ ...make({ event: "caught", cities: ["old"] }), id: "here" }),
    all = make({ event: "caught" }),
    e = { what: "caught" as const, kind: "", much: 1 },
    now = { ...noon, city: "old" as const };
  const first = raise([here, all], none, e, now, 1),
    second = raise([here, all], first.going, e, now, 2);
  assert.deepEqual([first.won.map((f) => f.id), second.won.map((f) => f.id)], [["here"], ["one"]]);
});
test("in the 1890s nobody is told about cars, phones or a parking spot: he hit a bicycle there and heard of a parked car", () => {
  const LATER =
    /\b(cars?|parked|parking|phone|truck|pickup|red light|traffic|flight|magnet|movie|radio|insurance|ads?)\b/i;
  for (const f of feats)
    if (!f.when.cities || f.when.cities.includes("old"))
      assert.ok(
        f.when.cities?.length === 1 || !LATER.test(`${f.title} ${f.line} ${f.reward}`),
        `${f.id}: ${LATER.exec(`${f.title} ${f.line} ${f.reward}`)?.[0]}`,
      );
  const won = (kind: string, city: Now["city"]): string[] =>
    raise(feats, none, { what: "bumped", kind, much: 5 }, { ...noon, city }, 0).won.map((f) => f.id);
  assert.deepEqual(
    [won("bike", "old"), won("parked car", "today"), won("bike", "today"), won("cart", "old")],
    [["old-hit"], ["car"], ["hit-bike"], ["old-cart"]],
  );
});
test("meeting clothes survive achievements and merge across tabs without adding trophies", () => {
  const kept = { ...none.kept, met: ["guard"] };
  const next = raise([make({ event: "place" })], { ...none, kept }, { what: "place", kind: "", much: 1 }, noon, 10);
  const saved = both(next.going.kept, { ...none.kept, met: ["guard", "mountie"] });
  assert.deepEqual(saved.met, ["guard", "mountie"]);
  assert.deepEqual(saved.won, { one: 10 });
});

test("an achievement whose line names the hour is won in that hour only", () => {
  const names = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven"];
  const said = feats.flatMap((f) => {
    const [, word] = /\bIt's (\w+) in the morning\b/i.exec(f.line) ?? [];
    return word ? [{ id: f.id, hours: f.when.hours, hour: names.indexOf(word.toLowerCase()) + 1 }] : [];
  });
  assert.ok(said.length > 0);
  for (const { id, hours, hour } of said) assert.deepEqual(hours, [hour, hour + 1], id);
});
