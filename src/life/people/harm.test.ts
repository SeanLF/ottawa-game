import assert from "node:assert/strict";
import { test } from "node:test";
import vehicles from "../../base/contracts/vehicles.json" with { type: "json" };
import law from "../../play/police/law.json" with { type: "json" };
import { hard } from "../crashes/damage-rules.ts";
import { deeds, energyOf, type Harm, harmOf, mild, rises, suffers, times } from "./harm.ts";

const ORDER: readonly Harm[] = ["stumbles", "falls", "hurt", "dead"],
  KMH = 1 / 3.6,
  LONG = { struck: 1, wake: 1.2 },
  tosses = Array.from({ length: 21 }, (_, k) => k / 20);
const level = (h: Harm): number => ORDER.indexOf(h);

test("a bicycle at 40 km/h hurts and does not kill, whatever his luck and age", () => {
  for (const ride of ["bike", "ebike", "cargo", "scooter", "skates", "board", "monowheel"])
    for (const frail of [false, true])
      for (const toss of tosses) assert.notEqual(harmOf(ride, 40 * KMH, frail, toss), "dead", ride);
  assert.equal(harmOf("bike", 40 * KMH, false, 0.5), "hurt");
  assert.equal(harmOf("bike", 24 * KMH, false, 0.5), "falls");
  assert.equal(harmOf("bike", 15 * KMH, false, 0.5), "stumbles");
});
test("a car kills hardly anybody at 30 km/h, some at 60 and nearly everybody at 90", () => {
  const died = (v: number): number =>
    tosses.filter((toss) => harmOf("car", v * KMH, false, toss) === "dead").length / tosses.length;
  assert.equal(died(30), 0);
  assert.ok(died(60) > 0.2 && died(60) < 0.9, `${died(60)}`);
  assert.equal(died(90), 1);
});
test("faster is never milder, and an old person never gets off more lightly", () => {
  for (const ride of Object.keys(vehicles.riders))
    for (const toss of [0, 0.5, 1])
      for (let v = 0; v < 30; v += 0.5) {
        assert.ok(level(harmOf(ride, v + 0.5, false, toss)) >= level(harmOf(ride, v, false, toss)));
        assert.ok(level(harmOf(ride, v, true, toss)) >= level(harmOf(ride, v, false, toss)));
      }
  assert.ok(energyOf("car", 10) > energyOf("bike", 10));
  assert.ok(hard.bike < hard.car);
});
test("who falls gets up and is angry, who is hurt waits for help, the dead stay", () => {
  const acts = (harm: Harm, up: number | null): string[] => {
    const out: string[] = [];
    for (let t = 0; t < 60; t += 0.05) {
      const now = suffers(harm, 0, 0.4, up, t, LONG)?.act ?? "goes on";
      if (out.at(-1) !== now) out.push(now);
    }
    return out;
  };
  assert.deepEqual(acts("stumbles", null), ["startle", "fist", "goes on"]);
  assert.deepEqual(acts("falls", null), ["struck", "holds", "wake", "fist", "goes on"]);
  assert.deepEqual(acts("hurt", null), ["struck", "holds"]);
  assert.deepEqual(acts("hurt", 12), ["struck", "holds", "wake", "goes on"]);
  assert.deepEqual(acts("dead", null), ["struck", "lie"]);
});
test("help brings him up sooner than waiting does", () => {
  assert.equal(rises(0, 5, 5 + times.helped - 0.1), false);
  assert.equal(rises(0, 5, 5 + times.helped + 0.1), true);
  assert.equal(rises(0, null, times.waits - 1), false);
  assert.equal(rises(0, null, times.waits + 1), true);
});
test("the worse the harm, the dearer the charge", () => {
  const fines = ORDER.map((h) => law.gives[deeds[h]].fine);
  assert.deepEqual(
    [...fines].sort((a, b) => a - b),
    fines,
  );
  assert.equal(new Set(fines).size, fines.length);
});
test("in gentle mode nobody is hurt, but he still falls", () => {
  assert.deepEqual(
    (["stumbles", "falls", "hurt", "dead"] as const).map((h) => [mild(h, true), mild(h, false)]),
    [
      ["stumbles", "stumbles"],
      ["falls", "falls"],
      ["falls", "hurt"],
      ["falls", "dead"],
    ],
  );
});
