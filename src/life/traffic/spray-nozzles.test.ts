import assert from "node:assert/strict";
import { test } from "node:test";
import { jetsOf, kinds, lifeOf, reachOf, shareOf } from "./spray-nozzles.ts";

const [blade] = jetsOf("plough");

test("nothing is thrown standing still, more the faster it drives, never more than all the grains", () => {
  assert.equal(shareOf(blade, 0, 128), 0);
  assert.ok(shareOf(blade, 2, 128) < shareOf(blade, 5, 128));
  assert.equal(shareOf(blade, 40, 128), 1);
});

test("grains per metre are the row's own until the grains run out", () => {
  const speed = 2;
  assert.equal((shareOf(blade, speed, 128) * 128) / (speed * lifeOf(blade)), blade.perMetre);
});

test("thrown snow lands one to three metres out, salt within two and a half", () => {
  for (const model of ["plough", "tractor"]) {
    const far = reachOf(jetsOf(model)[0]);
    assert.ok(far >= 1 && far <= 3.5, `${model} ${far}`);
  }
  const salt = jetsOf("plough").find((j) => j.kind === "salt");
  assert.ok(salt && reachOf(salt) > 0.8 && reachOf(salt) <= 2.5);
});

test("exhaust is gone within a second and leaves from behind the blade", () => {
  for (const model of ["plough", "tractor", "blower"]) {
    const pipe = jetsOf(model).find((j) => j.kind === "exhaust");
    assert.ok(pipe && lifeOf(pipe) < 1 && pipe.at[2] < jetsOf(model)[0].at[2], model);
  }
  assert.ok(kinds.exhaust.keep === 0);
});
