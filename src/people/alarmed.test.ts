import assert from "node:assert/strict";
import { test } from "node:test";
import { type Act, ACTS, alarmed, STANCE } from "./alarmed.ts";
import { person } from "./person.fixture.ts";

const names = Object.keys(ACTS) as Act[], sizes = [1.6, 1.75, 1.88], limbs = ["calf_l", "foot_l", "calf_r", "foot_r", "lowerarm_l", "hand_l", "lowerarm_r", "hand_r"];
test("no bone is stretched, and nobody sinks or floats", () => {
  for (const t of sizes) { const body = person(t), { pose, of } = alarmed(body); for (const name of names) for (let k = 0; k < ACTS[name].frames; k += 1) {
    const { at } = pose(name, k), low = Math.min(...at.map((p) => p.y));
    for (const bone of limbs) { const q = of(bone), up = body.parents[q], own = body.rest[q].distanceTo(body.rest[up]); assert.ok(Math.abs(at[q].distanceTo(at[up]) - own) < 0.012, `${name} ${k} ${bone}`); }
    assert.ok(low > -0.02 && low < 0.09, `${t} ${name} ${k} ${low.toFixed(3)}`);
  } }
});
test("hands up means beside the head, for everybody to see", () => {
  for (const t of sizes) { const { pose, of } = alarmed(person(t)); for (const name of ["yields", "yields-back"] as const) for (let k = 0; k < ACTS[name].frames; k += 1) { const { at } = pose(name, k); for (const s of ["l", "r"]) { const hand = at[of(`hand_${s}`)]; assert.ok(hand.y > at[of(`upperarm_${s}`)].y + 0.1 && Math.abs(hand.x) > 0.2, `${name} ${k} ${s}`); } } }
});
test("the phone is held before the eyes with both hands", () => {
  for (const t of sizes) { const { pose, of } = alarmed(person(t)), { at } = pose("films", 0), eyes = at[of("head")], [l, r] = ["hand_l", "hand_r"].map((n) => at[of(n)]); assert.ok(l.distanceTo(r) < 0.2, `${l.distanceTo(r)}`); assert.ok(Math.abs((l.y + r.y) / 2 - eyes.y) < 0.2 && l.z > eyes.z + 0.2, `${l.y - eyes.y} ${l.z - eyes.z}`); }
});
test("stepping back, a planted foot stays where it is on the ground", () => {
  const { pose, of } = alarmed(person(1.75)), { frames, fps, speed } = ACTS["yields-back"], foot = of("foot_l");
  for (let k = 1; k < frames * STANCE * 0.65; k += 1) { const by = (pose("yields-back", k).at[foot].z - pose("yields-back", k - 1).at[foot].z) * fps; assert.ok(Math.abs(by - speed) < 0.14, `frame ${k}: ${by.toFixed(2)} m/s`); }
});
