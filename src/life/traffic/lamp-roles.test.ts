import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import raw from "../../base/contracts/vehicles.json" with { type: "json" };
import { brakeOf, turnOf } from "../../base/contracts/vehicles.ts";
import { AMBER, BRAKE, lampRole, markLamps } from "./lamp-roles.ts";

test("every vehicle kind has a brake and turn row", () => {
  for (const [model, row] of Object.entries(raw.models) as [string, { brake: unknown; turn: unknown }][]) {
    assert.ok(row.brake, `${model} brake`);
    assert.ok(row.turn, `${model} turn`);
    assert.equal(lampRole(model, BRAKE), brakeOf(model) ? "brake" : undefined, model);
    assert.equal(lampRole(model, AMBER), turnOf(model) ? "turn" : "beacon", model);
  }
});

test("tag 96 is a turn signal on buses and a beacon on winter machines", () => {
  for (const model of ["citybus", "bendy", "bendy-front", "bendy-rear"])
    assert.equal(lampRole(model, AMBER), "turn", model);
  for (const model of ["plough", "tractor", "blower"]) assert.equal(lampRole(model, AMBER), "beacon", model);
  assert.equal(lampRole("plough", BRAKE), "brake");
  assert.equal(lampRole("buggy", BRAKE), undefined);
  assert.equal(lampRole("rail-rear", BRAKE), "brake");
});

test("the drawers use the shared row lookup and keep no list of their own", () => {
  for (const file of ["src/life/traffic/vehicle-renderer.ts", "src/life/public-transport/coach-material.ts"]) {
    const text = readFileSync(new URL(`../../../${file}`, import.meta.url), "utf8");
    assert.match(text, /from "\.\.?\/(traffic\/)?lamp-roles\.ts"/, file);
    assert.doesNotMatch(text, /step\(0\.95|0\.376|tagged\(kind,\s*96\)|tagged\(kind,\s*191\)/, file);
  }
});

const geometry = (alphas: number[]) => {
  const color = {
    count: alphas.length,
    getW: (k: number) => alphas[k],
    setW: (k: number, value: number) => {
      alphas[k] = value;
    },
  };
  return { getAttribute: (name: string) => (name === "color" ? color : undefined), alphas };
};

test("a transit beacon tag on a model without turn lamps is not drawn as a turn signal", () => {
  const turn = geometry([AMBER]),
    beacon = geometry([AMBER]),
    brake = geometry([BRAKE]);
  markLamps(turn as never, "citybus", "transit");
  markLamps(beacon as never, "plough", "transit");
  markLamps(brake as never, "plough", "road");
  assert.equal(turn.alphas[0], AMBER);
  assert.equal(beacon.alphas[0], 0);
  assert.equal(brake.alphas[0], BRAKE);
});
