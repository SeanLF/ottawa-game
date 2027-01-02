import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { aim, change, clock, type Field, fieldsOf, groupsOf, offered, rowsOf } from "./fields.ts";

const shape = z.object({
  season: z.enum(["spring", "summer"]).default("summer"),
  hour: z.number().min(0).max(24).default(9.6),
  layers: z.object({ cars: z.boolean() }).default({ cars: true }),
});
const fields = fieldsOf(z.toJSONSchema(shape, { io: "input" }), { "/hour": "Time" }),
  of = (path: string) => fields.find((f) => f.path === path) as Field;

test("a schema becomes one field for every value, nested ones with their own path", () => {
  assert.deepEqual(
    fields.map((f) => [f.path, f.kind, f.says]),
    [
      ["/season", "choice", "Season"],
      ["/hour", "amount", "Time"],
      ["/layers/cars", "toggle", "Cars"],
    ],
  );
});
test("a field that is held back is gone, with everything inside it", () => {
  assert.deepEqual(
    fieldsOf(z.toJSONSchema(shape, { io: "input" }), {}, ["/layers", "/hour"]).map((f) => f.path),
    ["/season"],
  );
});
test("a number without limits is an error, because a slider needs both ends", () => {
  assert.throws(() => fieldsOf(z.toJSONSchema(z.object({ speed: z.number() }))), /no control for \/speed/);
});
test("a step goes to the next quarter hour and stops at midnight", () => {
  assert.equal(change(of("/hour"), 9.6, 1), 9.75);
  assert.equal(change(of("/hour"), 9.6, -1), 9.5);
  assert.equal(change(of("/hour"), 9.75, 1), 10);
  assert.equal(change(of("/hour"), 24, 1), 24);
  assert.equal(change(of("/hour"), 0, -1), 0);
});
test("a choice stops at its ends, a toggle follows the direction", () => {
  assert.equal(change(of("/season"), "spring", 1), "summer");
  assert.equal(change(of("/season"), "summer", 1), "summer");
  assert.equal(change(of("/layers/cars"), true, -1), false);
});
test("a choice passes over what waits, and stays when nothing free is left on that side", () => {
  const f: Field = {
    path: "/ride",
    says: "Travel",
    kind: "choice",
    options: ["walk", "sled", "skates"].map((v) => ({ label: v, value: v })),
  };
  assert.equal(change(f, "walk", 1, { sled: "Snow" }), "skates");
  assert.equal(change(f, "walk", 1, { sled: "Snow", skates: "Ice" }), "walk");
  assert.equal(change(f, "sled", -1, { sled: "Snow" }), "walk");
});
test("what waits for snow is left out of the menu, except the one he is on", () => {
  const all = ["walk", "skates", "skis", "sled"].map((value) => ({ value })),
    winter = ["skis", "sled"],
    ids = (now: string, waits: Record<string, string>) =>
      offered(all, winter, waits, now).map((list) => list.map((o) => o.value));
  assert.deepEqual(ids("walk", { skates: "Ice", skis: "Snow", sled: "Snow" }), [["walk", "skates"], []]);
  assert.deepEqual(ids("skis", { skates: "Ice", skis: "Snow", sled: "Snow" }), [["walk", "skates"], ["skis"]]);
  assert.deepEqual(ids("walk", {}), [
    ["walk", "skates"],
    ["skis", "sled"],
  ]);
});
test("a choice with one answer is no setting, so the row Game waits for its first game", () => {
  const paths = (games: string[]) =>
    fieldsOf(z.toJSONSchema(z.object({ game: z.enum(["none", ...games]) }))).map((f) => f.path);
  assert.deepEqual([paths([]), paths(["zombies"])], [[], ["/game"]]);
});
const whole = fieldsOf(
    z.toJSONSchema(
      z.object({
        style: z.enum(["a", "b"]),
        now: z.boolean(),
        hour: z.number().min(0).max(24),
        layers: z.object({ cars: z.boolean(), bikes: z.boolean(), people: z.boolean() }),
        ride: z.enum(["walk", "bike"]),
      }),
    ),
  ),
  rows = rowsOf(whole);
test("toggles that belong together share a row, one that stands alone has its own", () => {
  assert.deepEqual(
    rows.map((r) => r.map((f) => f.path)),
    [["/style"], ["/now"], ["/hour"], ["/layers/cars", "/layers/bikes", "/layers/people"], ["/ride"]],
  );
});
test("no row is lost in the groups, also one that no group asks for", () => {
  const groups = groupsOf(rows, ["/now", "/layers", "/camera"]);
  assert.deepEqual(
    groups.map((g) => g.length),
    [1, 2, 2],
  );
  assert.deepEqual(groups.flat(), rows);
});
test("the controller moves along a row and between rows, and stops at the ends", () => {
  const walk = (from: string, ...ways: [number, number][]) => ways.reduce((at, way) => aim(rows, at, way), from);
  assert.equal(walk("/hour", [0, -1]), "/layers/cars");
  assert.equal(walk("/layers/cars", [1, 0]), "/layers/bikes");
  assert.equal(walk("/layers/cars", [1, 0], [1, 0], [1, 0]), "/layers/people");
  assert.equal(walk("/layers/people", [0, -1]), "/ride");
  assert.equal(walk("/style", [0, 1]), "/style");
  assert.equal(walk("/ride", [0, -1]), "/ride");
  assert.equal(walk("/gone", [0, 0]), "/style");
});
test("the time reads as a clock", () => {
  assert.deepEqual([0, 9.6, 23.999, 24].map(clock), ["00:00", "09:36", "24:00", "24:00"]);
});
