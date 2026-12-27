import { Vector3 } from "three";
import type { Body } from "./pose.ts";

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const person = (tall: number): Body => {
  const names: string[] = [],
    parents: number[] = [],
    rest: Vector3[] = [],
    add = (name: string, parent: string, p: Vector3) => {
      names.push(name);
      parents.push(names.indexOf(parent));
      rest.push(p.multiplyScalar(tall / 1.75));
    };
  add("pelvis", "", v(0, 0.97, 0));
  [1.0, 1.08, 1.16, 1.25, 1.34].forEach((y, k) => {
    add(`spine_0${k + 1}`, k ? `spine_0${k}` : "pelvis", v(0, y, 0));
  });
  add("neck_01", "spine_05", v(0, 1.47, 0));
  add("neck_02", "neck_01", v(0, 1.52, 0));
  add("head", "neck_02", v(0, 1.57, 0.01));
  add("lid_l", "head", v(0.03, 1.64, 0.09));
  for (const [s, x] of [
    ["l", 1],
    ["r", -1],
  ] as const) {
    add(`clavicle_${s}`, "spine_05", v(x * 0.03, 1.43, 0.01));
    add(`upperarm_${s}`, `clavicle_${s}`, v(x * 0.18, 1.42, 0));
    add(`lowerarm_${s}`, `upperarm_${s}`, v(x * 0.38, 1.24, 0));
    add(`hand_${s}`, `lowerarm_${s}`, v(x * 0.55, 1.07, 0.04));
    add(`middle_01_${s}`, `hand_${s}`, v(x * 0.61, 1.0, 0.06));
    add(`index_01_${s}`, `hand_${s}`, v(x * 0.61, 1.0, 0.09));
    add(`pinky_01_${s}`, `hand_${s}`, v(x * 0.61, 1.0, 0.03));
    add(`thigh_${s}`, "pelvis", v(x * 0.09, 0.92, 0));
    add(`calf_${s}`, `thigh_${s}`, v(x * 0.1, 0.5, 0.01));
    add(`foot_${s}`, `calf_${s}`, v(x * 0.1, 0.09, -0.02));
    add(`ball_${s}`, `foot_${s}`, v(x * 0.12, 0.02, 0.12));
  }
  return { names, parents, rest };
};
