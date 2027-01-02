import assert from "node:assert/strict";
import { test } from "node:test";
import { person } from "../../../life/people/person.fixture.ts";
import { ACTS, type Act, STANCE, undead } from "./poses.ts";

const names = Object.keys(ACTS) as Act[],
  sizes = [1.6, 1.75, 1.88],
  limbs = ["calf_l", "foot_l", "calf_r", "foot_r", "lowerarm_l", "hand_l", "lowerarm_r", "hand_r"];
test("no bone is stretched", () => {
  for (const t of sizes) {
    const body = person(t),
      { pose, of } = undead(body);
    for (const name of names)
      for (let k = 0; k < ACTS[name].frames; k += 1) {
        const { at } = pose(name, k);
        for (const bone of limbs) {
          const q = of(bone),
            up = body.parents[q],
            own = body.rest[q].distanceTo(body.rest[up]),
            now = at[q].distanceTo(at[up]);
          assert.ok(Math.abs(now - own) < 0.015, `${t} ${name} ${k} ${bone} ${now.toFixed(3)} for ${own.toFixed(3)}`);
        }
      }
  }
});
test("nothing sinks into the paving, and nobody floats", () => {
  for (const t of sizes) {
    const { pose } = undead(person(t));
    for (const name of names)
      for (let k = 0; k < ACTS[name].frames; k += 1) {
        const low = Math.min(...pose(name, k).at.map((p) => p.y));
        assert.ok(low > -0.02 && low < 0.09, `${t} ${name} ${k} ${low.toFixed(3)}`);
      }
  }
});
test("one act ends where the next begins", () => {
  const { pose } = undead(person(1.75)),
    joins: [Act, Act][] = [
      ["bitten", "turning"],
      ["turning", "rise"],
      ["rise", "lurch"],
      ["lunge", "lurch"],
      ["jolt", "lurch"],
      ["drop", "lie"],
      ["lurch", "lurch"],
    ];
  for (const [a, b] of joins) {
    const end = pose(a, ACTS[a].frames),
      from = pose(b, 0);
    end.at.forEach((p, q) => {
      assert.ok(p.distanceTo(from.at[q]) < 0.03, `${a} to ${b}, bone ${q}: ${p.distanceTo(from.at[q]).toFixed(3)}`);
    });
  }
});
test("a planted foot moves back at the speed of the walk, so it does not slide", () => {
  const { pose, of } = undead(person(1.75)),
    { frames, fps, speed } = ACTS.lurch,
    foot = of("foot_l");
  for (let k = 1; k < frames * STANCE * 0.75; k += 1) {
    const by = (pose("lurch", k - 1).at[foot].z - pose("lurch", k).at[foot].z) * fps;
    assert.ok(Math.abs(by - speed) < 0.12, `frame ${k}: ${by.toFixed(2)} m/s`);
  }
});
test("a body on the ground lies flat on its back", () => {
  const { pose, of } = undead(person(1.75)),
    { at } = pose("lie", 0);
  for (const bone of ["pelvis", "spine_05", "head", "foot_l", "foot_r", "hand_l"])
    assert.ok(at[of(bone)].y < 0.32, `${bone} ${at[of(bone)].y.toFixed(2)}`);
  assert.ok(at[of("head")].z < at[of("pelvis")].z - 0.4);
  assert.ok(
    at[of("calf_l")].x - at[of("calf_r")].x < 0.26 && at[of("calf_l")].y < 0.3,
    "legs together and down, for those in a skirt",
  );
});
