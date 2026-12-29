import assert from "node:assert/strict";
import { test } from "node:test";
import present from "../../builder/kinds.json" with { type: "json" };
import table from "../../builder/kinds-table.json" with { type: "json" };
import { expandKinds, kindsTable, light } from "./item-kind.ts";

test("the short kind table expands to the builder rows in the same order", () => {
  assert.deepEqual(expandKinds(table), present);
  assert.equal(kindsTable.parse(table).order.length, present.length);
});

test("a place inherits its family's shape and overrides what stands differently", () => {
  const short = {
      families: {
        bench: {
          room: 0.8,
          see: 80,
          near: 20,
          solid: [[0, 0, 0.4]],
          looks: [{ parts: [["bench"]] }],
          rows: [
            { name: "bench", variant: "base", city: 1 },
            { name: "bench_way", variant: "way", city: 2, see: 90 },
          ],
        },
      },
      order: [
        { family: "bench", variant: "base" },
        { family: "bench", variant: "way" },
      ],
    },
    rows = expandKinds(short);
  assert.deepEqual(
    rows.map(({ name, city, see, near, solid, looks }) => ({ name, city, see, near, solid, looks })),
    [
      { name: "bench", city: 1, see: 80, near: 20, solid: [[0, 0, 0.4]], looks: [{ parts: [["bench"]] }] },
      { name: "bench_way", city: 2, see: 90, near: 20, solid: [[0, 0, 0.4]], looks: [{ parts: [["bench"]] }] },
    ],
  );
});

test("a table place that does not exist and a kind that sees too near fail", () => {
  const base = {
    families: {},
    order: [{ family: "rack", variant: "way" }],
  };
  assert.throws(() => expandKinds(base), /no place for rack way/);
  assert.throws(
    () =>
      expandKinds({
        families: {
          rack: {
            room: 0.3,
            near: 30,
            see: 20,
            solid: [],
            looks: [{ parts: [["ring_post"]] }],
            rows: [{ name: "ring", variant: "ring", city: 1 }],
          },
        },
        order: [{ family: "rack", variant: "ring" }],
      }),
    /near exceeds see/,
  );
});

test("a light has exactly one colour source and a positive bar length", () => {
  const lamp = { lumens: 450, kelvin: 2700, at: [0, 0, 1] };
  assert.ok(light.safeParse(lamp).success);
  assert.equal(light.safeParse({ ...lamp, colour: "#397bff" }).success, false);
  assert.equal(light.safeParse({ ...lamp, kelvin: undefined }).success, false);
  assert.equal(light.safeParse({ ...lamp, long: 0 }).success, false);
});
