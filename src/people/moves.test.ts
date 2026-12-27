import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { type Move, MOVES, mover, STANCE } from "./moves.ts";
import { person } from "./person.fixture.ts";

const tall = [1.6, 1.75, 1.88],
  names = Object.keys(MOVES) as Move[];
test("no bone is stretched in any stride", () => {
  for (const t of tall) {
    const body = person(t),
      { pose, of } = mover(body);
    for (const name of names)
      for (let k = 0; k < MOVES[name].frames; k += 1) {
        const p = pose(name, k);
        for (const bone of ["calf_l", "foot_l", "calf_r", "foot_r", "lowerarm_l", "hand_l", "lowerarm_r", "hand_r"]) {
          const q = of(bone),
            up = body.parents[q],
            off = p.at[q].distanceTo(p.at[up]) - body.rest[q].distanceTo(body.rest[up]);
          assert.ok(Math.abs(off) < 0.012, `${t} ${name} ${k} ${bone}: ${off.toFixed(3)}`);
        }
      }
  }
});
test("every stride closes on itself, and no step jumps", () => {
  const body = person(1.75),
    { pose } = mover(body);
  for (const name of names)
    for (let k = 0; k < MOVES[name].frames; k += 1) {
      const [a, b] = [pose(name, k), pose(name, k + 1)];
      for (let q = 0; q < a.at.length; q += 1)
        assert.ok(
          a.at[q].distanceTo(b.at[q]) < (name === "jog" ? 0.3 : 0.13),
          `${name} ${k} ${body.names[q]} ${a.at[q].distanceTo(b.at[q]).toFixed(2)}`,
        );
    }
});
test("a skater pushes the left foot out and back first, then the right, and glides on the other", () => {
  const { pose, of } = mover(person(1.75)),
    start = pose("skate", 0),
    push = pose("skate", 9),
    other = pose("skate", 27),
    l = of("foot_l"),
    r = of("foot_r");
  assert.ok(push.at[l].x - start.at[l].x > 0.2 && push.at[l].z - start.at[l].z < -0.18);
  assert.ok(other.at[r].x < -0.28 && other.at[r].z < -0.18);
  for (let k = 0; k < 18; k += 1) {
    assert.ok(Math.abs(pose("skate", k).at[r].y - start.at[r].y) < 0.02, `glide ${k}`);
    assert.ok(pose("skate", k).bend.knee < 2.75, `knee ${k}`);
  }
  assert.ok(push.at[of("pelvis")].x < -0.03, "weight over the gliding foot");
});
test("skaters lean forward about 20 degrees and look ahead", () => {
  const { pose, of } = mover(person(1.75));
  for (const name of ["skate", "skate-calm"] as const)
    for (let k = 0; k < 36; k += 6) {
      const p = pose(name, k),
        back = p.at[of("neck_01")].clone().sub(p.at[of("pelvis")]),
        lean = (Math.atan2(back.z, back.y) * 180) / Math.PI;
      assert.ok(lean > 13 && lean < 30, `${name} ${lean.toFixed(0)}`);
      assert.ok(new Vector3(0, 0, 1).applyQuaternion(p.turn[of("head")]).y > -0.2);
    }
});
test("a jogger's planted foot goes back as fast as the jogger goes on", () => {
  const { frames, fps, speed } = MOVES.jog,
    { pose, of } = mover(person(1.75)),
    last = Math.floor(STANCE * frames);
  assert.ok(
    Math.abs(((pose("jog", 0).at[of("foot_l")].z - pose("jog", last).at[of("foot_l")].z) * fps) / last - speed) < 0.25,
  );
});
test("calm skaters keep their hands behind the back", () => {
  const { pose, of } = mover(person(1.75));
  for (let k = 0; k < 36; k += 5) {
    const p = pose("skate-calm", k);
    for (const s of ["l", "r"]) assert.ok(p.at[of(`hand_${s}`)].z < p.at[of("pelvis")].z - 0.05);
  }
});
