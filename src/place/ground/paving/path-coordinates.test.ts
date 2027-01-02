import assert from "node:assert/strict";
import { test } from "node:test";
import { coordinates, type Flat } from "./path-coordinates.ts";

const cos = Math.cos(0.7),
  sin = Math.sin(0.7),
  at = (s: number, d: number): [number, number] => [s * cos - d * sin, s * sin + d * cos],
  strip = (wide: number): { mesh: Flat; kerbs: number[] } => {
    const spots = [0, 1, 2, 3].flatMap((s) => [at(s, 0), at(s, wide)]);
    return {
      mesh: {
        x: spots.map((p) => p[0]),
        y: spots.map((p) => p[1]),
        index: [0, 1, 2].flatMap((k) => [k * 2, k * 2 + 2, k * 2 + 3, k * 2, k * 2 + 3, k * 2 + 1]),
      },
      kerbs: [0, 2, 2, 4, 4, 6],
    };
  },
  across = (x: number, y: number) => x * sin - y * cos;

test("a narrow walk is measured along its kerb and from it", () => {
  const { mesh, kerbs } = strip(1.6),
    got = coordinates(mesh, kerbs, across);
  assert.equal(got.length, mesh.x.length * 2);
  mesh.index.forEach((v) => {
    assert.ok(Math.abs(got[v * 2] - Math.floor(v / 2)) < 1e-3);
    assert.ok(Math.abs(got[v * 2 + 1] - (v % 2 ? -2.6 : -1)) < 1e-3);
  });
});

test("a plaza has one grid: a corner shared by triangles has one place in it", () => {
  const { mesh, kerbs } = strip(12),
    got = coordinates(mesh, kerbs, across),
    seen = new Map<number, string>();
  assert.equal(got.length, mesh.x.length * 2);
  mesh.index.forEach((v) => {
    const uv = `${got[v * 2]},${got[v * 2 + 1]}`;
    assert.equal(seen.get(v) ?? uv, uv);
    seen.set(v, uv);
  });
  const a = 0,
    b = 1;
  assert.ok(Math.abs(Math.hypot(got[b * 2] - got[a * 2], got[b * 2 + 1] - got[a * 2 + 1]) - 12) < 1e-2);
});
