import assert from "node:assert/strict";
import test from "node:test";
import { rows as contract, packRows, resolve } from "./model-part-schema.ts";
import { station, stationKinds, table, variantOf } from "./stations.ts";

test("every station kind fills the site with glass bays and all the shared fittings", () => {
  for (const kind of stationKinds) {
    const input = { kind, ...table.kinds[kind] },
      thing = station(input),
      names = Object.keys(thing.parts ?? {});
    assert.equal(names.filter((name) => name.startsWith("glass-")).length, input.bays);
    assert.equal(names.filter((name) => name.startsWith("ceiling-")).length, input.bays);
    for (const name of ["marker", "band", "gate", "stairs", "lift", "bench", "map", "racks"])
      assert.ok(names.includes(name), `${kind} ${name}`);
    assert.equal(
      names.some((name) => name.startsWith("back-") || name.startsWith("side-")),
      kind === "pavilion",
      kind,
    );
  }
});

test("a station row is one row of json and resolves through the composed things", () => {
  for (const row of table.list) {
    assert.ok(stationKinds.includes(row.kind as (typeof stationKinds)[number]), row.id);
    assert.ok(row.width > 0 && row.depth > 0 && row.bays > 0, row.id);
    const thing = station(row),
      pack = packRows(contract, [thing]);
    const flat = resolve(thing.id, { variant: variantOf(row.seed), seed: row.seed }, pack);
    assert.ok(
      flat.some((one) => one.leaf === "station:glass"),
      row.id,
    );
    assert.ok(
      flat.some((one) => one.leaf === "station:marker"),
      row.id,
    );
  }
});

test("seed and variants choose the stair or escalator side", () => {
  const base = { kind: "trackside", width: 90, depth: 14, bays: 15, sign: "Test" },
    even = station({ ...base, seed: 2 }),
    odd = station({ ...base, seed: 3 });
  assert.notDeepEqual(even.parts?.stairs?.at, odd.parts?.stairs?.at);
  const pack = packRows(contract, [even]),
    stairs = resolve(even.id, {}, pack).filter((one) => one.leaf.startsWith("station:stair")),
    lift = resolve(even.id, { variant: "escalator" }, pack).filter((one) => one.leaf.startsWith("station:escal"));
  assert.equal(stairs.length, 1);
  assert.equal(lift.length, 1);
});
