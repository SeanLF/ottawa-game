import assert from "node:assert/strict";
import test from "node:test";
import { WHITE } from "./generator/material-slots.ts";
import { KIT, Mesh } from "./generator/mesh-writer.ts";
import { pour, type Soup } from "./mesh-buffers.ts";

type Three = [number, number, number];
const house = (mesh: Mesh) =>
  ({
    lot: { x: 0, y: 0, ux: 1, uy: 0, width: 6, depth: 6, seed: 1, start: false, end: false, base: 0, floors: 2 },
    b: {
      walls: { body: "render" },
      colours: { wall: "#d6cfbe", trim: "#d6cfbe" },
      seed: 1,
      ground: 0,
      storey: 3,
      eaves: 4,
      window: { sill: 1, width: 1, height: 1 },
      sides: [],
    },
    style: { variant: "", jut: true },
    mesh,
    copies: [],
  }) as unknown as Parameters<typeof pour>[1];
const soupOf = (mesh: Mesh): Soup => {
  const soup: Soup = {};
  pour(soup, house(mesh), true, [0, 0]);
  return soup;
};
const lathe = () => {
  const mesh = new Mesh();
  mesh.lathe(
    "stucco",
    WHITE,
    KIT,
    [0, 0, 0],
    [
      [0.5, 0],
      [0.5, 1],
    ],
    24,
  );
  return mesh.smoothed(35);
};
const box = () => {
  const mesh = new Mesh();
  mesh.box("stucco", WHITE, KIT, [-0.5, 0.5], [0, 1], [-0.5, 0.5], "fblrtd");
  return mesh;
};
const sub = (a: Three, b: Three): Three => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Three, b: Three): Three => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Three): Three => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const dot = (a: Three, b: Three): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const face = ({ p }: { p: Three[] }): Three => unit(cross(sub(p[1], p[0]), sub(p[2], p[0])));
const triangles = (soup: Soup) =>
  Object.values(soup)
    .filter((s): s is NonNullable<typeof s> => !!s)
    .flatMap((s) => {
      const ns = (s as { normal?: number[] }).normal ?? [];
      return Array.from({ length: s.at.length / 9 }, (_, t): { p: Three[]; n: Three[] } => ({
        p: [0, 1, 2].map((j): Three => [s.at[t * 9 + j * 3], s.at[t * 9 + j * 3 + 1], s.at[t * 9 + j * 3 + 2]]),
        n: [0, 1, 2].map(
          (j): Three => [
            ns[t * 9 + j * 3] ?? Number.NaN,
            ns[t * 9 + j * 3 + 1] ?? Number.NaN,
            ns[t * 9 + j * 3 + 2] ?? Number.NaN,
          ],
        ),
      }));
    });

test("a smoothed lathe keeps one normal at each shared corner around the round wall", () => {
  const list = triangles(soupOf(lathe()));
  let shared = 0;
  for (let a = 0; a < list.length; a++)
    for (let b = a + 1; b < list.length; b++) {
      const pairs = list[a].p.flatMap((p, i) =>
        list[b].p.flatMap((q, j) =>
          Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-4 ? [[i, j] as const] : [],
        ),
      );
      if (pairs.length < 2) continue;
      for (const [i, j] of pairs)
        assert.ok(dot(list[a].n[i], list[b].n[j]) > 0.999, `${list[a].n[i]} vs ${list[b].n[j]}`);
      shared += 1;
    }
  assert.ok(shared > 0);
});
test("a plain box keeps flat normals on every corner", () => {
  const list = triangles(soupOf(box()));
  assert.ok(list.length >= 12);
  for (const tri of list) {
    const flat = face(tri);
    for (const n of tri.n) assert.ok(dot(n, flat) > 0.999, `${n} vs ${flat}`);
  }
});
test("every normal is unit length and faces the same side as its triangle", () => {
  for (const tri of [...triangles(soupOf(lathe())), ...triangles(soupOf(box()))]) {
    const flat = face(tri);
    for (const n of tri.n) {
      assert.ok(Math.abs(Math.hypot(...n) - 1) < 0.01, `${n}`);
      assert.ok(dot(n, flat) > 0.3, `${n} vs ${flat}`);
    }
  }
});
test("each soup list has as many normals as positions", () => {
  for (const soup of [soupOf(lathe()), soupOf(box())])
    for (const s of Object.values(soup)) if (s) assert.equal((s as { normal?: number[] }).normal?.length, s.at.length);
});
