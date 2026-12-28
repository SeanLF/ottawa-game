import assert from "node:assert/strict";
import { test } from "node:test";
import raw from "./vehicles.json" with { type: "json" };
import {
  beaconsOf,
  driverNameOf,
  fleetMass,
  lensOf,
  lensSettings,
  modelMass,
  pushShare,
  riderMass,
} from "./vehicles.ts";

type Row = { mass: number; driver: string; lens?: string; beacon?: number[][] | string };
const rows = raw.models as Record<string, Row>,
  presets = raw.lenses.presets as Record<string, { head: number[]; tail: number[]; reach?: number }>;

test("every model, rider and fleet has its mass, and a model keeps it through a suffix", () => {
  for (const [model, row] of Object.entries(rows)) {
    assert.equal(modelMass(model), row.mass, model);
    assert.equal(modelMass(`${model}-snow`), row.mass, model);
    assert.ok(row.driver.length > 0, model);
    assert.equal(driverNameOf(`${model}-snow`), row.driver, model);
  }
  for (const [ride, value] of Object.entries(raw.riders)) {
    const mass = typeof value === "number" ? value : rows[value].mass;
    assert.equal(riderMass(ride), mass, ride);
  }
  for (const [fleet, model] of Object.entries(raw.fleets)) assert.equal(fleetMass(fleet), rows[model].mass, fleet);
  assert.equal(riderMass("unknown-ride"), riderMass("walk"));
  assert.equal(fleetMass("unknown-fleet"), riderMass("car"));
  assert.equal(modelMass("unknown-model"), undefined);
});

test("every lens and beacon reference resolves to the rows that name them", () => {
  for (const [model, row] of Object.entries(rows)) {
    const lens = lensOf(model),
      expected = row.lens ? presets[row.lens] : undefined;
    assert.deepEqual(lens, expected, model);
    const beacon = beaconsOf(model),
      named = row.beacon,
      positions = typeof named === "string" ? rows[named].beacon : named;
    assert.deepEqual(beacon, positions, model);
    if (beacon) assert.ok(beacon.length % 2 === 0, model);
  }
  assert.equal(lensSettings.reach, raw.lenses.reach);
  assert.equal(lensSettings.near, raw.lenses.near);
  assert.deepEqual(lensSettings.head, raw.lenses.head);
  assert.deepEqual(lensSettings.tail, raw.lenses.tail);
});

test("the heavier vehicle always pushes the lighter one out of its way", () => {
  const models = Object.entries(rows);
  for (const [light, a] of models)
    for (const [heavy, b] of models) {
      const one = pushShare(a.mass, b.mass),
        two = pushShare(b.mass, a.mass);
      assert.ok(Math.abs(one + two - 1) < 1e-12, `${light} ${heavy}`);
      if (b.mass >= a.mass * raw.holds) assert.equal(one, 1, `${light} ${heavy}`);
      if (a.mass >= b.mass * raw.holds) assert.equal(one, 0, `${light} ${heavy}`);
    }
});
