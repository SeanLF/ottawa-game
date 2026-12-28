import assert from "node:assert/strict";
import { test } from "node:test";
import { coordinates, type Edge, NARROW, runs } from "./along.ts";

test("a walk is measured along its kerb and square across it, however the street turns", () => {
  const cos = Math.cos(0.7),
    sin = Math.sin(0.7),
    at = (s: number, d: number): [number, number] => [s * cos - d * sin, s * sin + d * cos],
    edges: Edge[] = [0, 1, 2, 3].map((k) => [...at(k, 0), ...at(k + 1, 0)] as Edge),
    across = (x: number, y: number) => -x * sin + y * cos,
    list = runs([edges[2], edges[0], edges[3], edges[1]], (x, y) => 1.6 - across(x, y)),
    got = coordinates(list, 0, [...at(1.2, 0.2), ...at(1.8, 0.2), ...at(1.2, 1)]);
  assert.ok(Math.abs(got[0] - 1.2) < 1e-6);
  assert.ok(Math.abs(got[2] - got[0] - 0.6) < 1e-6);
  assert.ok(Math.abs(got[4] - got[0]) < 1e-6);
  assert.ok(Math.abs(got[5] - NARROW - 1) < 1e-6);
});
