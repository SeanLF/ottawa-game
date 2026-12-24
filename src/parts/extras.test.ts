import assert from "node:assert/strict";
import test from "node:test";
import buildings from "./buildings.json" with { type: "json" };
import { dormers, eaves, lined, recess, traced } from "./extras.mjs";

const slope = (high: number) => ({ ring: [[0, 0], [12, 0], [12, 4], [0, 4]], holes: [], box: [0, 0, 12, 4], roof: [[[0, 0, high], [12, 0, high], [12, 4, high + 6]], [[0, 0, high], [12, 4, high + 6], [0, 4, high + 6]]] });

test("a box is traced by its middle, its sides and its turn", () => {
  const { ring } = traced({ at: [10, 20], long: 8, wide: 2, turn: 90, height: 5 });
  assert.deepEqual(ring.map((p: number[]) => p.map(Math.round)), [[11, 16], [11, 24], [9, 24], [9, 16]]);
});

test("dormers stand on the lower edge of a steep roof only", () => {
  const roof = slope(10), found = eaves([roof], roof, 3);
  assert.equal(found.length, 1);
  assert.deepEqual(found[0].out, [0, -1]);
  assert.equal(found[0].long, 12);
});

test("no dormer looks into the wall of a higher neighbour", () => {
  const roof = slope(10), wall = { ring: [[0, -5], [12, -5], [12, 0], [0, 0]], holes: [], roof: [[[0, -5, 30], [12, -5, 30], [12, 0, 30]], [[0, -5, 30], [12, 0, 30], [0, 0, 30]]] };
  assert.equal(eaves([roof, wall], roof, 3).length, 0);
});

test("a dormer ends where its ridge meets the slope", () => {
  const all: number[][] = [], s = { put: (_: string, points: number[][]) => { all.push(...points); } }, roof = slope(10), [eave] = eaves([roof], roof, 3);
  dormers(s, eave, { every: 4, wide: 1.5, high: 1.8 }, { wall: "granite", roof: "copper" }, {});
  for (const [x, y, z] of all) assert.ok(x > 0 && x < 12 && y >= 0 && y <= 4.01 && z <= 10 + y * 1.5 + 3.4);
  assert.ok(Math.abs(Math.max(...all.map((p) => p[1])) - Math.max(...all.map((p) => (p[2] - 10) / 1.5))) < 0.1);
});

const area = (w: { a: number[]; b: number[]; down: number[] }) => (Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) * (w.a[2] - w.down[0] + w.b[2] - w.down[1])) / 2;
const face = (high: number, long = 20) => ({ a: [0, 0, high], b: [long, 0, high], down: [-4, -4], n: [0, -1] });
const cut = (w: ReturnType<typeof face>, bands: number[][]) => {
  const got = { solid: 0, glass: 0, deep: 0 }, s = { wall: (kind: "solid" | "glass", q: ReturnType<typeof face>) => { got[kind] += area(q); }, put: (_: string, points: number[][]) => { got.deep = Math.max(got.deep, ...points.map((p) => p[1])); }, bar: () => {} };
  recess(s, w, bands, { wall: "ribbed", tone: undefined, detail: true });
  return got;
};

test("a wall with glass storeys has no gap: stone and glass together cover all of it", () => {
  const w = face(9), { solid, glass, deep } = cut(w, [[4, 7], [-2, 1]]);
  assert.ok(Math.abs(solid + glass - area(w)) < 1e-6);
  assert.ok(Math.abs(glass - 19 * 6) < 1e-6);
  assert.ok(deep > 2, "there is a room behind the glass");
});

test("glass that does not fit into a wall leaves the wall whole", () => {
  for (const [w, bands] of [[face(9), [[7, 10]]], [face(9), [[-6, -5]]], [face(9, 3), [[1, 3]]]] as const) assert.deepEqual(cut(w, bands as unknown as number[][]), { solid: area(w), glass: 0, deep: 0 });
});

test("a hedge stands behind its wall, never over the street", () => {
  const rows: number[][] = [];
  lined({ bar: (a: number[], b: number[], wide: number) => { rows.push([a[1] - wide / 2, b[1] - wide / 2]); } }, face(3), { look: "grass", high: 0.7, wide: 0.9, inset: 0.7 }, undefined);
  assert.ok(rows.flat().every((y) => y >= 0.7 - 1e-6));
});

test("every row says in which city its building stands", () => {
  for (const b of buildings) assert.ok(b.cities.every((c) => c === "today" || c === "solarpunk") && new Set(b.cities).size === b.cities.length, b.name);
});
