import assert from "node:assert/strict";
import { test } from "node:test";
import { type Blast, bursts, leaves, over, piece, quakes, row } from "./blast.ts";

const at = (into: Blast["into"], z = 10): Blast => ({ x: 0, y: 0, z, floor: 0, t: 0, face: 0, v: 90, into, size: 1, kind: 0, coat: 0 }), all = Array.from({ length: row.pieces }, (_, k) => k);
test("fast it blows up, slowly it only breaks, and a landing that holds does neither", () => { assert.ok(bursts(85, true)); assert.ok(bursts(-30, true)); assert.ok(!bursts(8, true)); assert.ok(!bursts(85, false)); });
test("off a wall every piece falls back outside, none goes into the house", () => { for (const k of all) { const [vx, vy] = leaves(k, at("wall")); assert.ok(vx < 0 && Number.isFinite(vy), `${k}: ${vx}`); } });
test("the pieces fly, come down on the ground and stay there", () => {
  for (const into of ["wall", "ground", "water"] as const) for (const k of all) {
    let high = 0;
    for (let t = 0; t < 14; t += 0.05) { const p = piece(k, at(into), t); assert.ok(p.z >= -1e-6, `${into} ${k} at ${t}: ${p.z}`); high = Math.max(high, p.z); }
    const end = piece(k, at(into), 14), later = piece(k, at(into), 40);
    assert.ok(high > 10 && end.lies && end.z < 1e-6 && Math.hypot(end.x, end.y) < 260);
    assert.deepEqual({ ...later }, { ...end });
  }
});
test("near it the picture shakes at once and hard, far away later and hardly", () => { assert.ok(quakes(20, 0.1) > 0.9); assert.equal(quakes(700, 1), 0); assert.ok(quakes(700, 2.1) > 0 && quakes(700, 2.1) < 0.1); assert.equal(quakes(20, 5), 0); });
test("after a while nothing is left of it", () => { assert.ok(!over(row.smokes)); assert.ok(over(row.lies + 1)); });
