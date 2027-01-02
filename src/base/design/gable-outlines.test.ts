import assert from "node:assert/strict";
import { test } from "node:test";
import { gablesOn } from "../../place/buildings/houses/gables.ts";
import { gableLine } from "../../place/buildings/nordic/generator/gable.ts";
import type { House } from "../../place/buildings/nordic/generator/house-styles.ts";
import sample from "./gable-outlines.sample.json" with { type: "json" };
import { outline, row } from "./gable-outlines.ts";

const same = (got: unknown, want: unknown, where: string): void => {
  if (typeof want === "number") {
    assert.equal(typeof got, "number", where);
    if (typeof got !== "number") return;
    assert.ok(Math.abs(got - want) <= 0.00001, `${where}: ${got} vs ${want}`);
    return;
  }
  if (Array.isArray(want)) {
    assert.ok(Array.isArray(got), where);
    if (!Array.isArray(got)) return;
    assert.equal(got.length, want.length, `${where}: length`);
    want.forEach((value, k) => same(got[k], value, `${where}[${k}]`));
    return;
  }
  if (want && typeof want === "object") {
    assert.ok(got && typeof got === "object", where);
    if (!got || typeof got !== "object") return;
    const found = got as Record<string, unknown>,
      keys = Object.keys(want);
    assert.deepEqual(Object.keys(found).sort(), keys.sort(), `${where}: keys`);
    for (const key of keys) same(found[key], (want as Record<string, unknown>)[key], `${where}.${key}`);
    return;
  }
  assert.equal(got, want, where);
};

const shaped = (shape: string, width: number, rise: number, eaves: number): House =>
  ({
    eaves,
    roof: { rise },
    sides: [{ width }, { width }],
    style: { gable: shape },
  }) as House;

test("every outline keeps the numbers it had before the table", () => {
  for (const entry of sample.gableLine) {
    const line = gableLine(shaped(entry.shape, entry.width, entry.rise, entry.eaves), 0);
    same(line, entry.line, `gableLine ${entry.shape} ${entry.width} m ${entry.rise} m`);
  }
  for (const entry of sample.gablesOn) {
    const all = gablesOn([0, entry.front], entry.slope, {
      line: outline(entry.shape, 1, 1),
      rise: entry.set.rise,
      panes: entry.set.panes,
      at: entry.set.at,
      wide: entry.set.wide,
    });
    same(all, entry.gables, `gablesOn ${entry.shape} ${entry.front} m`);
  }
});

test("a row with an unknown field and an unknown name are refused", () => {
  assert.ok(
    row.safeParse({
      points: [
        { u: 0, v: 0 },
        { u: 1, v: 1 },
      ],
    }).success,
  );
  assert.equal(
    row.safeParse({
      points: [
        { u: 0, v: 0 },
        { u: 1, v: 1 },
      ],
      extra: true,
    }).success,
    false,
  );
  assert.throws(() => outline("unknown", 1, 1), /unknown/);
});
