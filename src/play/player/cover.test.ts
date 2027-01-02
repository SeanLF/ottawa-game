import assert from "node:assert/strict";
import { test } from "node:test";
import type { Box, Part, Triple } from "../games/zombies/gun-state.ts";
import { type Between, hides, partAt, walled } from "./cover.ts";
import { crouch } from "./crouch.ts";

const him = { x: 10, y: 0, z: 70 },
  gun: Triple = [0, 0, 71.4],
  PARTS: Part[] = ["head", "chest", "belly", "leg"];
const wall = (high: number, from = 0): { edges: Float32Array } => ({
    edges: Float32Array.from([9, -3, 9, 3, from, high, 70, 0]),
  }),
  bare: Between = { walls: [], cars: [], struck: () => null };
const car: Box = { x: 8.8, y: 0, z: 70, dx: 0, dy: 1, front: 2.3, rear: -2.3, half: 0.95, low: 0.1, high: 1.5 };
const safe = (between: Between, high: number, from = gun): string =>
  PARTS.filter((part) => hides(between, from, partAt(him, part, high))).join(" ");

test("in the open nothing covers him, down or not", () => {
  assert.equal(safe(bare, 1), "");
  assert.equal(safe(bare, crouch.body), "");
});
test("a low wall covers his legs while he stands and all of him when he is down", () => {
  assert.equal(safe({ ...bare, walls: [wall(1.05)] }, 1), "belly leg");
  assert.equal(safe({ ...bare, walls: [wall(1.05)] }, crouch.body), "head chest belly leg");
});
test("a car leaves only his head free while he stands", () => {
  assert.equal(safe({ ...bare, cars: [car] }, 1), "chest belly leg");
  assert.equal(safe({ ...bare, cars: [car] }, crouch.body), "head chest belly leg");
});
test("from the air one shoots over the car", () => {
  assert.equal(safe({ ...bare, cars: [car] }, crouch.body, [9, 0, 82]), "");
});
test("a planter covers what is behind it and not what is over it", () => {
  const planter = (from: Triple, way: Triple, reach: number) => {
    const far = (9.3 - from[0]) / way[0];
    return far < reach && from[2] + way[2] * far < 70.7 ? { far } : null;
  };
  assert.equal(safe({ ...bare, struck: planter }, 1), "leg");
  assert.equal(safe({ ...bare, struck: planter }, crouch.body), "belly leg");
});
test("a wall beside the line, behind him or over it stops nothing", () => {
  assert.equal(walled([{ edges: Float32Array.from([9, 1, 9, 3, 0, 5, 70, 0]) }], gun, partAt(him, "chest", 1)), false);
  assert.equal(
    walled([{ edges: Float32Array.from([11, -3, 11, 3, 0, 5, 70, 0]) }], gun, partAt(him, "chest", 1)),
    false,
  );
  assert.equal(walled([wall(6, 2.5)], gun, partAt(him, "chest", 1)), false);
});
