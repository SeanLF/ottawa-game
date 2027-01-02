import assert from "node:assert/strict";
import test from "node:test";
import rules from "../rules.json" with { type: "json" };
import { CORNER, dressLots, LEFT, RIGHT, useRules } from "./facades.ts";
import type { Lots } from "./js/lots.js";

useRules(rules);
const lotsWith = (flags: number, seed: number): Lots => ({
  n: 1,
  x: new Float32Array([0]),
  z: new Float32Array([0]),
  l: new Float32Array([6]),
  d: new Float32Array([6]),
  sin: new Float32Array([0]),
  cos: new Float32Array([1]),
  floors: new Uint8Array([3]),
  fabric: new Uint8Array([0]),
  use: new Uint8Array([0]),
  front: new Uint8Array([flags]),
  seed: new Uint8Array([seed]),
  block: new Uint16Array([0]),
  cells: [],
  origin: [0, 0],
});
const turretAt = (flags: number, seed: number): boolean =>
  dressLots(
    lotsWith(flags, seed),
    [],
    () => true,
    () => 0,
  ).styles.get(0)?.piece === "turret";
test("no house without CORNER gets the turret over 500 seeds, and one with it sometimes does", () => {
  for (let seed = 0; seed < 500; seed++) {
    for (const flags of [LEFT, RIGHT, LEFT | RIGHT]) assert.equal(turretAt(flags, seed), false, `${flags} ${seed}`);
  }
  let turrets = 0;
  for (let seed = 0; seed < 500; seed++) if (turretAt(LEFT | CORNER, seed)) turrets += 1;
  assert.ok(turrets > 0);
});
