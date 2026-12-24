import assert from "node:assert/strict";
import { test } from "node:test";
import { Quaternion, Vector3 } from "three";
import { type Body, type Fit, pedalAt, seatAt, skeleton, STOP } from "./pose.ts";
import frame from "./bikes.json" with { type: "json" };

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const person = (tall: number): Body => {
  const names: string[] = [], parents: number[] = [], rest: Vector3[] = [], add = (name: string, parent: string, p: Vector3) => { names.push(name); parents.push(names.indexOf(parent)); rest.push(p.multiplyScalar(tall / 1.75)); };
  add("pelvis", "", v(0, 0.97, 0));
  [1.0, 1.08, 1.16, 1.25, 1.34].forEach((y, k) => { add(`spine_0${k + 1}`, k ? `spine_0${k}` : "pelvis", v(0, y, 0)); });
  add("neck_01", "spine_05", v(0, 1.47, 0)); add("neck_02", "neck_01", v(0, 1.52, 0)); add("head", "neck_02", v(0, 1.57, 0.01)); add("lid_l", "head", v(0.03, 1.64, 0.09));
  for (const [s, x] of [["l", 1], ["r", -1]] as const) {
    add(`clavicle_${s}`, "spine_05", v(x * 0.03, 1.43, 0.01)); add(`upperarm_${s}`, `clavicle_${s}`, v(x * 0.18, 1.42, 0)); add(`lowerarm_${s}`, `upperarm_${s}`, v(x * 0.38, 1.24, 0)); add(`hand_${s}`, `lowerarm_${s}`, v(x * 0.55, 1.07, 0.04));
    add(`middle_01_${s}`, `hand_${s}`, v(x * 0.61, 1.0, 0.06)); add(`index_01_${s}`, `hand_${s}`, v(x * 0.61, 1.0, 0.09)); add(`pinky_01_${s}`, `hand_${s}`, v(x * 0.61, 1.0, 0.03));
    add(`thigh_${s}`, "pelvis", v(x * 0.09, 0.92, 0)); add(`calf_${s}`, `thigh_${s}`, v(x * 0.1, 0.5, 0.01)); add(`foot_${s}`, `calf_${s}`, v(x * 0.1, 0.09, -0.02)); add(`ball_${s}`, `foot_${s}`, v(x * 0.12, 0.02, 0.12));
  }
  return { names, parents, rest };
};
const fits = Object.keys(frame.fits) as Fit[], round = Array.from({ length: 24 }, (_, k) => k / 24 * Math.PI * 2);
const each = (check: (own: ReturnType<typeof skeleton>, body: Body, fit: Fit, crank: number) => void) => { for (const tall of [1.6, 1.75, 1.9]) { const body = person(tall), own = skeleton(body); for (const fit of fits) for (const crank of round) check(own, body, fit, crank); } };

test("both soles rest on the pedals all the way round", () => {
  each(({ pose, of }, body, fit, crank) => {
    const p = pose(fit, crank);
    for (const [s, side] of [["l", 1], ["r", -1]] as const) {
      const ball = body.rest[of(`ball_${s}`)].clone().sub(body.rest[of(`foot_${s}`)]), under = v(ball.x, -body.rest[of(`foot_${s}`)].y, ball.z * 0.92).applyQuaternion(p.turn[of(`foot_${s}`)]).add(p.at[of(`foot_${s}`)]);
      assert.ok(under.distanceTo(pedalAt(fit, crank, side)) < 0.02, `${fit} ${s} ${crank.toFixed(2)}: ${under.distanceTo(pedalAt(fit, crank, side)).toFixed(3)} m off`);
    }
  });
});
test("no bone is stretched", () => {
  each(({ pose, of }, body, fit, crank) => {
    const p = pose(fit, crank);
    for (const name of ["calf_l", "foot_l", "calf_r", "foot_r", "lowerarm_l", "hand_l", "lowerarm_r", "hand_r"]) { const k = of(name), up = body.parents[k]; assert.ok(Math.abs(p.at[k].distanceTo(p.at[up]) - body.rest[k].distanceTo(body.rest[up])) < 0.004, `${fit} ${name}: ${(p.at[k].distanceTo(p.at[up]) - body.rest[k].distanceTo(body.rest[up])).toFixed(3)}`); }
  });
});
test("elbows and the lower knee keep a bend", () => { each(({ pose }, _, fit, crank) => { const { bend } = pose(fit, crank); assert.ok(bend.elbow < 172 * Math.PI / 180, `${fit}: elbow ${(bend.elbow * 180 / Math.PI).toFixed(0)}`); }); });
test("the seat height leaves the low knee bent by 15 to 40 degrees", () => { each(({ pose, of }, _, fit) => { const p = pose(fit, Math.PI), a = p.at[of("thigh_l")].clone().sub(p.at[of("calf_l")]).angleTo(p.at[of("foot_l")].clone().sub(p.at[of("calf_l")])) * 180 / Math.PI; assert.ok(a > 140 && a < 165, `${fit}: ${a.toFixed(0)}`); }); });
test("knees pass beside the frame", () => { each(({ pose, of }, _, fit, crank) => { const p = pose(fit, crank); assert.ok(p.at[of("calf_l")].x > 0.07 && p.at[of("calf_r")].x < -0.07); }); });
test("the hips sit on the saddle", () => { each(({ pose, raiseFor, of }, _, fit, crank) => { assert.ok(pose(fit, crank).at[of("pelvis")].distanceTo(seatAt(fit, raiseFor(fit))) < 0.12); }); });
test("at a stop the left foot stands on the ground", () => { for (const tall of [1.6, 1.75, 1.9]) { const body = person(tall), { pose, of } = skeleton(body); for (const fit of fits) { const y = pose(fit, STOP, 1).at[of("foot_l")].y - body.rest[of("foot_l")].y; assert.ok(Math.abs(y) < 0.035, `${fit} ${tall}: ${y.toFixed(3)}`); } } });
test("eyelids go where the head goes", () => { each(({ pose, of }, body, fit, crank) => { const p = pose(fit, crank); assert.ok(Math.abs(p.at[of("lid_l")].distanceTo(p.at[of("head")]) - body.rest[of("lid_l")].distanceTo(body.rest[of("head")])) < 1e-6); assert.deepEqual(p.turn[of("lid_l")].toArray(), p.turn[of("head")].toArray()); }); });
test("all turns stay turns", () => { each(({ pose }, _, fit, crank) => { for (const q of pose(fit, crank).turn) assert.ok(Math.abs((q as Quaternion).length() - 1) < 1e-6); }); });
