import assert from "node:assert/strict";
import { test } from "node:test";
import { holes, storeys } from "./front.ts";
import { house, roles, shutBy } from "./house.ts";
import { crown, outline } from "./opening.ts";
import { inset, outlines, type Ring, sideOf } from "./outline.ts";
import told from "./rows.json" with { type: "json" };
import { face, type Row, rows } from "./shape.ts";

const list = rows.parse(told);
const box = (w: number, d: number, top = 15, from = 0): Ring => ({ base: 70, from, top, sides: [[0, 0, w, 0], [w, 0, w, d], [w, d, 0, d], [0, d, 0, 0]].map(([ax, ay, bx, by]) => ({ a: [ax, ay] as const, b: [bx, by] as const, foot: 0 })) });
const row = (more: Partial<Row> = {}): Row => ({ own: 1, sure: 1, roof: { form: "flat", ridge: "along", tone: "#444444", tall: 0 }, pictures: [{ on: 0, file: "a", credit: "b", line: [0, 0, 12, 0] }], faces: [face.parse({ wall: { made: "brick", tone: "#aa6644" }, trim: "#cccccc", frame: "#222222", each: 3, ground: { units: [{ kind: "shop", door: "left" }, { kind: "door" }] }, floors: [{ n: 2, shape: "round" }], cornice: { on: "both" } })], ...more });
const ask = (r: Row, fine = true) => house({ row: r, ring: box(12, 10), shut: [], seed: 3, room: 12, fine });

test("every row names its photo and its author, and no house stands twice", () => {
  assert.equal(new Set(list.map((r) => r.own)).size, list.length);
  for (const r of list) for (const p of r.pictures) assert.ok(p.credit.length > 3 && p.file.startsWith(`${r.own}_`), `${r.own}`);
  for (const r of list) for (const f of r.faces) assert.ok(f.on === undefined || r.pictures.some((p) => p.on === f.on), `${r.own} speaks of picture ${f.on}`);
});
test("wall pieces in one line become one side", () => {
  const w = new Float32Array([[0, 0, 5, 0], [5, 0, 10, 0], [10, 0, 10, 8], [10, 8, 0, 8], [0, 8, 0, 0]].flatMap((q) => [...q, 0, 9, 70, 2]));
  const [ring, ...more] = outlines(w, null, 2);
  assert.equal(more.length, 0);
  assert.equal(ring.sides.length, 4);
  assert.deepEqual([ring.base, ring.top, ring.sides[0].b], [70, 9, [10, 0]]);
});
test("the upper part of a tower stands on the lower one, without a ground floor of its own", () => {
  const flat = (from: number, to: number) => [[0, 0, 10, 0], [10, 0, 10, 8], [10, 8, 0, 8], [0, 8, 0, 0]].flatMap((q) => [...q, from, to, 70, 2]), rings = outlines(new Float32Array([...flat(0, 20), ...flat(20, 60)]), null, 2);
  assert.deepEqual(rings.map((r) => [r.from, r.top]), [[0, 20], [20, 60]]);
  const { solid } = house({ row: row(), ring: rings[1], shut: [], seed: 3, room: 12, fine: true });
  for (let k = 1; k < solid.at.length; k += 3) assert.ok(solid.at[k] >= 70 + 20 - 0.5);
});
test("a photographed line finds its own side, not the one across the yard", () => {
  const { sides } = box(12, 10);
  assert.equal(sideOf(sides, [0.4, 0.3, 11.5, 0.2]), 0);
  assert.equal(sideOf(sides, [11, 10.3, 1, 10.2]), 2);
  assert.equal(sideOf(sides, [0, 5, 12, 5]), -1);
});
test("storeys fill the wall from the ground floor to the cornice", () => {
  const plan = storeys(row().faces[0], 4, 14);
  assert.deepEqual(plan.map((p) => [p.v0, p.v1]), [[4, 9], [9, 14]]);
});
test("windows stay inside their bay and storey, side by side", () => {
  for (const lights of [1, 2, 3, 5]) {
    const open = holes({ ...row().faces[0].floors[0], lights, w: 0.9 }, 2, 5, 4, 8);
    assert.equal(open.length, lights);
    open.forEach((h, k) => { assert.ok(h.u0 >= 2 && h.u1 <= 5 && h.v0 >= 4 && h.v1 <= 8 && (!k || h.u0 > open[k - 1].u1)); });
  }
});
test("the top of an opening runs from side to side and reaches its height", () => {
  for (const shape of ["flat", "low", "round", "point"] as const) {
    const h = { u0: 1, u1: 2.2, v0: 0, v1: 2, shape }, line = crown(h);
    assert.ok(Math.abs(line[0][0] - 1) < 1e-9 && Math.abs(line[line.length - 1][0] - 2.2) < 1e-9);
    assert.ok(Math.abs(Math.max(...line.map((p) => p[1])) - 2) < 1e-9);
    assert.ok(outline(h, 0.07).every(([u, v]) => u >= 1.06 && u <= 2.14 && v >= 0.06 && v <= 1.94));
  }
});
test("a roof moves in only on the sides that lean", () => {
  const rim = inset(box(12, 10).sides, [1, 0, 0, 2]).map((p) => p.map((n) => Math.round(n * 100) / 100 + 0));
  assert.deepEqual(rim, [[2, 1], [12, 1], [12, 10], [2, 10]]);
});
test("the photographed side gets its faces, the side at the neighbour nothing", () => {
  assert.deepEqual(roles({ row: row(), ring: box(12, 10), shut: box(12, 10).sides.map((side) => shutBy(side, (x) => x > 12)) }).map((r) => (typeof r === "string" ? r : r.length)), [1, "blank", "plain", "plain"]);
});
test("a house is made of whole triangles with a length-one normal, and stays near its outline", () => {
  const roof = { ridge: "across" as const, tone: "#883333", tall: 3 }, [one] = row().faces;
  const porch = face.parse({ ...one, porch: { tone: "#ffffff", span: [0, 0.5], up: 2, deep: 1 }, swags: { tall: 1, tone: "#ccbbaa" } });
  for (const r of [row(), row({ faces: [porch] }), row({ roof: { ...roof, form: "mansard", dormers: { shape: "arch", each: 3 } } }), row({ roof: { ...roof, form: "gable" } }), row({ roof: { ...roof, form: "gable", ridge: "along" } }), row({ roof: { ...roof, form: "hip" } })]) for (const fine of [true, false]) {
    const { solid, glass } = ask(r, fine);
    for (const h of [solid, glass]) {
      assert.equal(h.index.length % 3, 0);
      assert.ok(h.index.length > 0 && h.index.every((k) => k < h.at.length / 3));
      assert.ok(h.at.every(Number.isFinite));
      for (let k = 0; k < h.up.length; k += 3) assert.ok(Math.abs(Math.hypot(h.up[k], h.up[k + 1], h.up[k + 2]) - 1) < 1e-6);
      for (let k = 0; k < h.at.length; k += 3) assert.ok(h.at[k] > -2 && h.at[k] < 14 && h.at[k + 1] < 70 + 16 && -h.at[k + 2] > -2 && -h.at[k + 2] < 12);
    }
  }
});
test("a pitched roof looks up, and its highest line is the top of the house", () => {
  for (const [form, ridge] of [["gable", "across"], ["gable", "along"], ["hip", "along"]] as const) {
    const { solid } = ask(row({ roof: { form, ridge, tone: "#883333", tall: 3 } })), top = 70 + 15;
    let high = -Infinity;
    for (let k = 0; k < solid.at.length; k += 3) { high = Math.max(high, solid.at[k + 1]); if (Math.abs(solid.tone[(k / 3) * 4] - 0.2462) < 1e-3 && solid.at[k + 1] > top - 3.5) assert.ok(solid.up[k + 1] > 0.1, `${form} ${ridge} has a piece that looks down`); }
    assert.ok(Math.abs(high - top) < 0.1, `${form} ${ridge} ends at ${high}`);
  }
});
test("windows sit in the wall, not on it, and the far version is much lighter", () => {
  const { glass, solid } = ask(row()), far = ask(row(), false);
  for (let k = 0; k < glass.at.length; k += 3) if (glass.up[k + 2] > 0.99) assert.ok(-glass.at[k + 2] > 0.1, "glass in front of the wall");
  assert.ok(far.solid.index.length * 3 < solid.index.length);
});
