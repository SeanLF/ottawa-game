import assert from "node:assert/strict";
import { test } from "node:test";
import { admit, type City, type Known, nothing, replay } from "./city-change-records.ts";
import { addresses, find, idle, live, settle, shapes, type Table, usual } from "./tuning-tables.ts";

const known: Known = { models: new Set(["kit/bench"]), tables: usual };
const bench = { kind: "thing", id: "b1", value: { model: "kit/bench", x: 10, y: 8 } };
const asked = {
  text: "A tree here",
  x: 1,
  y: 2,
  z: 70,
  on: "ground",
  eye: { x: 0, y: 0, look: 0, tilt: 0, lift: 0 },
  world: "today",
  month: 7,
  hour: 12,
};
const wish = (more: object = {}) => ({ kind: "wish", id: "w1", value: { ...asked, ...more } }),
  tune = (id: string, to: unknown) => ({ kind: "tune", id, value: { to } });
const after = (...all: unknown[]) =>
  all.reduce<City>((city, a) => {
    const v = admit(city, a, known);
    assert.ok(v.ok, JSON.stringify(v));
    return v.city;
  }, nothing);
const no = (a: unknown, city: City = nothing) => {
  const v = admit(city, a, known);
  assert.equal(v.ok, false, JSON.stringify(a));
  return v.ok ? "" : v.why.join();
};

test("a bench is put down, moved and taken away again", () => {
  assert.equal(after(bench).thing.b1.size, 1);
  assert.equal(after(bench, { ...bench, value: { ...bench.value, x: 12 } }).thing.b1.x, 12);
  assert.deepEqual(after(bench, { ...bench, value: null }), nothing);
});
test("what would break the city is refused with a reason", () => {
  assert.match(no({ ...bench, value: { ...bench.value, model: "kit/tank" } }), /no model/);
  assert.match(no({ ...bench, id: "b2" }, after(bench)), /already stands/);
  assert.match(no({ ...bench, value: { ...bench.value, x: 1e9 } }), /value\.x/);
  assert.match(no({ kind: "thing", id: "gone", value: null }), /no thing/);
  assert.match(no({ kind: "building", id: "town hall", value: {} }), /number of a building/);
  assert.match(no({ kind: "building", id: "12", value: { colour: "red" } }), /#b5673c/);
  no("nonsense");
  no({ kind: "weapon", id: "a", value: {} });
});
test("a wish goes from new to answered to seen, and its words stay his", () => {
  const done = after(wish(), wish({ state: "doing" }), wish({ state: "done", answer: "Planted" }));
  assert.equal(
    after(wish(), wish({ state: "done", answer: "Planted" }), wish({ state: "seen", answer: "Planted" })).wish.w1.state,
    "seen",
  );
  assert.match(no(wish({ state: "done" }), after(wish())), /needs an answer/);
  assert.match(no(wish({ state: "seen" }), after(wish())), /cannot become seen/);
  assert.match(no(wish({ text: "A bush here", state: "doing" }), done), /words/);
  assert.match(no(wish({ state: "done", answer: "x" })), /starts as new/);
});
test("a number changes by its address, inside what the table allows", () => {
  assert.equal(after(tune("traffic.cars.most", 10), tune("traffic.cars.most", 20)).tune["traffic.cars.most"].to, 20);
  after(tune("months.December.snow", 0.2), tune("light.5.power", 3));
  assert.match(no(tune("traffic.cars.most", 9000)), /<=160/);
  assert.match(no(tune("traffic.cars.most", "many")), /number/);
  assert.match(no(tune("traffic.cars.gap", 0)), />=0.3/);
  assert.match(no(tune("traffic.cars", 1)), /no value/);
  assert.match(no(tune("traffic.__proto__.x", 1)), /no value/);
  assert.match(no(tune("weather.rain", 1)), /no table/);
  assert.match(no(tune("months.December.season", 1)), /is a word/);
  assert.match(no(tune("light.0.up", 80)), /in order/);
});
test("a list keeps its length: only the rows it has can be named", () => {
  for (const at of ["light", "light.0.sun", "flow.hours.cars", "months"])
    for (const key of ["length", "-1", "1e9", "01", "99", "__proto__", "constructor"])
      for (const to of [0, 3, 1e9]) assert.match(no(tune(`${at}.${key}`, to)), /no value/, `${at}.${key}`);
  for (const key of ["length", "-1", "1e9", "__proto__"])
    assert.match(no(tune(`light.${key}.power`, 1)), /no value/, key);
  assert.equal(shapes.light.safeParse((usual.light as unknown[]).slice(1)).success, false);
});
test("two tunes that are each fine may not break the table together", () => {
  const kinds = Object.keys((usual.traffic as typeof live.traffic).ploughs.teams).map((k) =>
      tune(`traffic.ploughs.teams.${k}`, 0),
    ),
    last = kinds.pop();
  assert.match(no(last, after(...kinds)), /above 0/);
});
test("every table fits its own shape and every number in it can be named", () => {
  for (const name of Object.keys(shapes) as Table[]) assert.ok(shapes[name].safeParse(usual[name]).success, name);
  for (const [name, table] of Object.entries(usual))
    for (const at of addresses(table)) {
      if (idle(`${name}.${at}`)) continue;
      const found = find(table, at.split("."));
      after(tune(`${name}.${at}`, found?.holder[found.key]));
    }
});
test("a number settles into the table the page reads, and goes back when the tune is dropped", () => {
  const { cars } = live.traffic,
    was = cars.most;
  settle({ "traffic.cars.most": { to: 3 }, "months.July.rain": { to: 1 } });
  assert.deepEqual([cars.most, live.months[6].rain], [3, 1]);
  settle({});
  assert.deepEqual([cars.most, live.months[6].rain], [was, 0]);
});
test("the log alone gives the city back, and a line cut short by a crash does not lose the rest", () => {
  const lines = [
    JSON.stringify({ at: "2026-12-24T20:00:00Z", ...bench }),
    JSON.stringify({ kind: "old", id: "x", value: 1 }),
    "",
    '{"kind":"thi',
  ];
  assert.equal(replay(lines).thing.b1.x, 10);
});
test("no number in the tables can be set without bounds, and one that nothing reads is refused with the reason", () => {
  for (const [name, table] of Object.entries(usual))
    for (const at of addresses(table))
      for (const to of [-1e12, 1e12]) assert.ok(no(tune(`${name}.${at}`, to)), `${name}.${at}`);
  assert.match(no(tune("traffic.buses.gap", 3)), /nothing reads it/);
});
test("thumbs that slip on the controller are not a wish, but an old one can still be answered", () => {
  assert.match(no(wish({ text: "fj" })), /three letters/);
  assert.match(no(wish({ text: "f j ' 1 2" })), /three letters/);
  const old = replay([JSON.stringify({ at: "2026-12-24", by: "page", ...wish({ text: "fj" }) })]);
  assert.equal(admit(old, wish({ text: "fj", state: "done", answer: "A slip" }), known).ok, true);
});
