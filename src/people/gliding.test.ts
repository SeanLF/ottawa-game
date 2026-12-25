import assert from "node:assert/strict";
import { test } from "node:test";
import { type Act, ACTS, BAR, DECK, glider } from "./gliding.ts";
import { person } from "./person.fixture.ts";
import type { Body, Pose } from "./pose.ts";

const names = Object.keys(ACTS) as Act[], sizes = [1.6, 1.75, 1.88], limbs = ["calf_l", "foot_l", "calf_r", "foot_r", "lowerarm_l", "hand_l", "lowerarm_r", "hand_r"];
const each = (job: (p: Pose, name: Act, k: number, body: Body, of: (bone: string) => number) => void): void => { for (const t of sizes) { const body = person(t), { pose, of } = glider(body); for (const name of names) for (let k = 0; k < ACTS[name].frames; k += 1) job(pose(name, k), name, k, body, of); } };
test("no bone is stretched", () => each(({ at }, name, k, body, of) => { for (const bone of limbs) { const q = of(bone), up = body.parents[q], own = body.rest[q].distanceTo(body.rest[up]); assert.ok(Math.abs(at[q].distanceTo(at[up]) - own) < 0.012, `${name} ${k} ${bone} ${(at[q].distanceTo(at[up]) - own).toFixed(3)}`); } }));
test("whoever rides a scooter keeps both hands on its bar", () => each(({ at }, name, k, _, of) => {
  if (!name.startsWith("scoots")) return;
  for (const [s, sign] of [["l", 1], ["r", -1]] as const) { const p = at[of(`hand_${s}`)]; assert.ok(Math.hypot(p.x - sign * BAR.x, p.y - BAR.y, p.z - BAR.z) < 0.13, `${name} ${k} ${s} ${p.toArray().map((q) => q.toFixed(2)).join(" ")}`); }
}));
test("the standing foot stays on the deck, and nobody waits in the air", () => each(({ at }, name, k, body, of) => {
  const [kind, stop] = name.split("-") as [keyof typeof DECK, string?], low = body.rest[of("foot_l")].y, left = at[of("foot_l")].y - low, right = at[of("foot_r")].y - low;
  assert.ok(Math.abs(left - DECK[kind]) < 0.03, `${name} ${k} left ${left.toFixed(3)}`);
  if (stop) assert.ok(Math.abs(right) < 0.03, `${name} ${k} right ${right.toFixed(3)}`);
  assert.ok(right > -0.03, `${name} ${k} right ${right.toFixed(3)}`);
}));
test("every ride goes on where its movement began", () => { for (const t of sizes) { const { pose } = glider(person(t)); for (const name of names) { const end = pose(name, ACTS[name].frames - 1).at, next = pose(name, 0).at; end.forEach((p, q) => { assert.ok(p.distanceTo(next[q]) < 0.05, `${name} bone ${q} ${p.distanceTo(next[q]).toFixed(3)}`); }); } } });
