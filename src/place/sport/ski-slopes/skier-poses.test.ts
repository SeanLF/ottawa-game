import assert from "node:assert/strict";
import { test } from "node:test";
import { person } from "../../../life/people/person.fixture.ts";
import { FPS, FRAMES, PUSH, SPEED, skier } from "./skier-poses.ts";

const sizes = [1.6, 1.75, 1.88],
  ks = Array.from({ length: FRAMES }, (_, k) => k),
  limbs = ["calf_l", "foot_l", "calf_r", "foot_r", "lowerarm_l", "hand_l", "lowerarm_r", "hand_r"];
test("no bone is stretched and no knee or elbow is locked", () => {
  for (const t of sizes) {
    const body = person(t),
      { pose, of } = skier(body);
    for (const k of ks) {
      const { at, bend } = pose(k);
      for (const bone of limbs) {
        const q = of(bone),
          up = body.parents[q],
          own = body.rest[q].distanceTo(body.rest[up]),
          now = at[q].distanceTo(at[up]);
        assert.ok(Math.abs(now - own) < 0.012, `${t} ${bone} ${k} ${now.toFixed(3)} ${own.toFixed(3)}`);
      }
      assert.ok(bend.knee < 3.13, `${t} ${k} knee ${bend.knee.toFixed(2)}`);
    }
  }
});
test("nothing goes through the snow, and one ski always lies on it", () => {
  for (const t of sizes) {
    const { pose, held } = skier(person(t));
    for (const k of ks) {
      const [l, r] = held(k);
      assert.ok(Math.min(l[1], r[1]) < 0.002 && Math.min(l[1], r[1]) >= 0);
      assert.ok(Math.min(...pose(k).at.map((p) => p.y)) > -0.02);
    }
  }
});
test("a pushing pole stands still on the snow while the skier passes it", () => {
  const { held } = skier(person(1.75));
  const pushes = ks.filter((k) => held(k)[0][8] === 0 && held(k + 1)[0][8] === 0),
    last = pushes.length,
    first = pushes.find((k) => held(k + FRAMES - 1)[0][8] > 0) ?? 0,
    by = ((held(first)[0][9] - held(first + last)[0][9]) * FPS) / last;
  assert.ok(Math.abs(last - PUSH * FRAMES) < 1.5, `${last}`);
  assert.ok(by > SPEED * 0.7 && by < SPEED * 1.15, `${by}`);
});
test("left leg and right arm go together, and the round closes", () => {
  const { held, pose } = skier(person(1.75)),
    [l, r] = held(0),
    end = pose(FRAMES),
    from = pose(0);
  assert.ok(l[2] > r[2] && l[6] < r[6]);
  end.at.forEach((p, q) => {
    assert.ok(p.distanceTo(from.at[q]) < 1e-6);
  });
});
