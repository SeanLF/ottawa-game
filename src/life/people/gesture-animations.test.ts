import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { CHALK, DEEDS, type Deed, doer } from "./gesture-animations.ts";
import { person } from "./person.fixture.ts";

const names = Object.keys(DEEDS) as Deed[],
  sizes = [1.35, 1.6, 1.88];
test("no bone is stretched in any deed", () => {
  for (const t of sizes) {
    const body = person(t),
      { pose, of } = doer(body);
    for (const name of names)
      for (let k = 0; k < DEEDS[name].frames; k += 1) {
        const { at } = pose(name, k);
        for (const bone of ["calf_l", "foot_l", "calf_r", "foot_r", "lowerarm_l", "hand_l", "lowerarm_r", "hand_r"]) {
          const q = of(bone),
            up = body.parents[q],
            own = body.rest[q].distanceTo(body.rest[up]),
            now = at[q].distanceTo(at[up]);
          assert.ok(Math.abs(now - own) < 0.012, `${t} ${name} ${k} ${bone} ${now.toFixed(3)} for ${own.toFixed(3)}`);
        }
      }
  }
});
test("nothing sinks into the paving, and nobody floats", () => {
  for (const t of sizes) {
    const { pose, of } = doer(person(t));
    for (const name of names)
      for (let k = 0; k < DEEDS[name].frames; k += 1) {
        const { at } = pose(name, k),
          low = Math.min(...at.map((p) => p.y));
        assert.ok(low > -0.02 && low < 0.06, `${t} ${name} ${k} ${low.toFixed(3)}`);
        assert.ok(at[of("pelvis")].y > 0.2);
      }
  }
});
test("every deed ends as it began", () => {
  const { pose } = doer(person(1.75));
  for (const name of names) {
    const a = pose(name, 0),
      b = pose(name, DEEDS[name].frames);
    a.at.forEach((p, q) => {
      assert.ok(p.distanceTo(b.at[q]) < 0.02, `${name} ${q}`);
    });
  }
});
test("a drawing child kneels on both knees, props itself on one hand and moves the other over the ground ahead of them", () => {
  const { pose, of } = doer(person(1.35)),
    xs: number[] = [];
  for (let k = 0; k < DEEDS.draw.frames; k += 1) {
    const { at } = pose("draw", k),
      l = at[of("hand_l")],
      r = at[of("hand_r")],
      knees = [at[of("calf_l")], at[of("calf_r")]];
    for (const knee of knees)
      assert.ok(knee.y < 0.12 && Math.abs(knee.z) < 0.08, `knee ${knee.toArray().map((q) => q.toFixed(2))}`);
    assert.ok(l.y < 0.13 && r.y < 0.17, `hands ${l.y.toFixed(2)} ${r.y.toFixed(2)}`);
    assert.ok(Math.abs(r.z - CHALK) < 0.16);
    xs.push(r.x);
  }
  assert.ok(Math.max(...xs) - Math.min(...xs) > 0.12);
});
test("a startled person has both hands up before the chest, a scolding one shakes the right hand above the shoulder", () => {
  const { pose, of } = doer(person(1.75)),
    up = pose("startle", 6);
  for (const s of ["l", "r"]) assert.ok(up.at[of(`hand_${s}`)].y > 1.15 && up.at[of(`hand_${s}`)].z > 0.12);
  const zs = Array.from({ length: 26 }, (_, k) => pose("fist", k + 8)).map(({ at }) => {
    assert.ok(at[of("hand_r")].y > at[of("upperarm_r")].y);
    return at[of("hand_r")].z;
  });
  assert.ok(
    zs.filter((z, k) => k > 0 && k < zs.length - 1 && z > zs[k - 1] && z >= zs[k + 1]).length >= 3,
    zs.map((z) => z.toFixed(2)).join(),
  );
});
test("a parent's arm crosses the chest of the child at the left hand, ahead of it and below its chin", () => {
  const { pose, of } = doer(person(1.75)),
    hand = pose("shield", 14).at[of("hand_l")];
  assert.ok(
    hand.x > 0.4 && hand.y > 0.8 && hand.y < 1.02 && hand.z > 0.2,
    hand
      .toArray()
      .map((q) => q.toFixed(2))
      .join(),
  );
});
test("a kneeling child's thighs face forward, so the trousers do not wring", () => {
  const { pose, of } = doer(person(1.35)),
    { turn } = pose("draw", 0);
  for (const s of ["l", "r"]) {
    const front = new Vector3(0, 0, 1).applyQuaternion(turn[of(`thigh_${s}`)]);
    assert.ok(
      front.z > 0.7,
      `${s} ${front
        .toArray()
        .map((q) => q.toFixed(2))
        .join()}`,
    );
  }
});
