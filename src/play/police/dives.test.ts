import assert from "node:assert/strict";
import { test } from "node:test";
import { person } from "../../life/people/person.fixture.ts";
import { ACTS, type Act, diver } from "./dives.ts";
import law from "./law.json" with { type: "json" };

const { pose, of } = diver(person(1.78)),
  at = (name: Act, k: number, bone: string) => pose(name, k).at[of(bone)];
test("he jumps from his feet and ends on his chest, and nothing goes under the ground", () => {
  assert.ok(at("dives", 0, "head").y > 1.35 && at("dives", 17, "head").y < 0.55);
  assert.ok(at("sprawls", 0, "head").z > 0.4 && at("sprawls", 0, "foot_l").z < -0.6);
  for (const name of Object.keys(ACTS) as Act[])
    for (let k = 0; k < ACTS[name].frames; k += 1)
      for (const p of pose(name, k).at) assert.ok(p.y > 0.005, `${name} ${k} ${p.y.toFixed(3)}`);
});
test("no part of him jumps between two frames", () => {
  for (const name of Object.keys(ACTS) as Act[])
    for (let k = 1; k < ACTS[name].frames; k += 1)
      pose(name, k).at.forEach((p, b) => {
        const far = p.distanceTo(pose(name, k - 1).at[b]);
        assert.ok(far < 0.24, `${name} ${k} bone ${b} ${far.toFixed(2)}`);
      });
});
test("each movement lasts as long as the rule that shows it", () => {
  const long = (name: Act) => ACTS[name].frames / ACTS[name].fps;
  assert.ok(long("dives") > law.tackle.lasts && long("gets-up") > law.tackle.rises);
});
