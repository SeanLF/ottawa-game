import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { bake } from "../../../life/people/bakes.ts";
import type { Body } from "../../../life/people/pose.ts";
import { library, type Take } from "./motion-capture.ts";
import { onto, type RecordedPose } from "./pose-retargeting.ts";
import { RECORDED, type Recorded as RecordedName, TAKES } from "./zombie-animations.ts";

const [folk, from, out = folk] = process.argv.slice(2),
  read = library(from),
  own: Record<string, Take> = Object.fromEntries(
    await Promise.all(Object.entries(TAKES).map(async ([name, { take }]) => [name, await read(take)])),
  );
const SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  TURN = Math.PI * 2,
  nod = (a: number): Quaternion => new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), a);
const palm = (sign: number, fingers: Vector3, thumb: Vector3): Quaternion => {
  const x = fingers.clone().normalize().multiplyScalar(sign),
    z = thumb.clone().addScaledVector(x, -thumb.dot(x)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, z.clone().cross(x), z));
};
const jerks =
  (yaw: number, down: number, roll: number, sinks = 0) =>
  (p: RecordedPose, u: number): RecordedPose => {
    const much = Math.sin(Math.PI * Math.min(1, Math.max(0, u)) ** 0.45),
      whole = new Quaternion().setFromEuler(new Euler(down * much, yaw * much, roll * much)),
      half = new Quaternion().slerp(whole, 0.5),
      foot = p.low.p.clone();
    for (const [n, o] of Object.entries(p))
      if (/^(mid|chest|neck|head|clavicle|upperarm|lowerarm|hand)/.test(n)) {
        const q = n === "mid" ? half : whole;
        o.p.sub(foot).applyQuaternion(q).add(foot);
        o.q.premultiply(q);
      }
    for (const [n, o] of Object.entries(p)) if (!/^(calf|foot|ball)/.test(n)) o.p.y -= sinks * much;
    return p;
  };
const edits: Record<string, (p: RecordedPose, u: number, first: RecordedPose) => RecordedPose> = {
  left: jerks(0.75, -0.18, 0.16),
  right: jerks(-0.75, -0.18, -0.16),
  back: jerks(0.1, -0.62, 0),
  trips: jerks(0.25, 0.5, 0.12, 0.17),
  trails: (p: RecordedPose, u: number): RecordedPose => {
    for (const [s, sign] of SIDES) {
      const sway = Math.sin(TURN * u + (sign > 0 ? 0 : 2.4)),
        up = new Vector3(sign * 0.34, -0.42 + 0.1 * sway, -0.84),
        fore = new Vector3(sign * 0.16, 0.02 + 0.22 * sway, -0.96);
      p[`lowerarm_${s}`].p.copy(p[`upperarm_${s}`].p).addScaledVector(up.normalize(), 0.28);
      p[`hand_${s}`].p.copy(p[`lowerarm_${s}`].p).addScaledVector(fore.normalize(), 0.25);
      p[`hand_${s}`].q.copy(palm(sign, fore, new Vector3(-sign * 0.5, -1, 0)));
    }
    return p;
  },
  drags: (p: RecordedPose, u: number, first: RecordedPose): RecordedPose => {
    for (const [s, sign] of SIDES) {
      const sway = nod(0.05 * Math.sin(TURN * u + sign));
      for (const n of ["calf", "foot", "ball"]) {
        const o = p[`${n}_${s}`],
          was = first[`${n}_${s}`];
        o.p.copy(was.p).sub(first[`thigh_${s}`].p).applyQuaternion(sway).add(p[`thigh_${s}`].p);
        o.p.y = Math.max(0.05, o.p.y);
        o.q.copy(was.q);
      }
    }
    p.head.q.slerp(
      new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.25 * Math.sin(TURN * u)).multiply(nod(-0.1)),
      0.75,
    );
    return p;
  },
};
const poser = (body: Body) => {
  const put = onto(body);
  const pose = (act: string | number, k: number) => {
    const id = String(act),
      lies = id.endsWith("-lies"),
      name = (lies ? id.slice(0, -5) : id) as RecordedName,
      { first, last, once, edit, slides, lift } = TAKES[name],
      { frames } = RECORDED[name],
      u = (lies ? frames - 1 : k) / (once ? frames - 1 : frames),
      at = own[name].at(first + u * (last - first)),
      p = edit ? edits[edit](at, u, own[name].at(first)) : at;
    return put(p, own[name], new Vector3(p.pelvis.p.x, 0, p.pelvis.p.z).multiplyScalar(1 - slides), lift * u).pose;
  };
  return { pose };
};
bake("undead-5", RECORDED, poser, folk, out);
