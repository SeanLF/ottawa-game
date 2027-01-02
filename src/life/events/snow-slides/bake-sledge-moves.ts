import { Quaternion, Vector3 } from "three";
import { bake } from "../../people/bakes.ts";
import { type Body, rig } from "../../people/pose.ts";
import { facing } from "../../people/stance.ts";
import { SLEDGE } from "./sledge-lesson.ts";

const [folk, out] = process.argv.slice(2),
  v = (x: number, y: number, z: number) => new Vector3(x, y, z),
  tip = (deg: number) => new Quaternion().setFromAxisAngle(v(1, 0, 0), (deg * Math.PI) / 180);
const sitter = (body: Body) => {
  const { of, arm, leg, start, grip } = rig(body),
    reach = arm("l")[0] + arm("l")[1],
    size = reach / 0.56,
    long = leg("l")[0] + leg("l")[1];
  return (act: keyof typeof SLEDGE.acts, k: number) => {
    const now = start(),
      a = (k / SLEDGE.acts[act].frames) * Math.PI * 2,
      shake = 0.012 * Math.sin(a * 3),
      up = act === "whoops",
      low = facing([-16, 0, 0]),
      top = facing([up ? -20 + 3 * Math.sin(a) : -8 + 2 * Math.sin(a), 0, 3 * Math.sin(a)]);
    now.trunk(v(0, 0.115 * size + shake, -0.12), low, (share) => low.clone().slerp(top, share));
    now.head(facing([up ? -12 : 4, 0, 4 * Math.sin(a)]));
    for (const [s, sign] of [
      ["l", 1],
      ["r", -1],
    ] as const) {
      const f = (up ? v(sign * 0.25, 1, 0.1) : v(sign * -0.1, -0.7, 0.75)).normalize(),
        palm = up ? v(-sign * 0.3, 0, 1) : v(-sign, 0, 0),
        flat = palm.addScaledVector(f, -palm.dot(f)).normalize(),
        { hold } = grip(s, sign, v(0, 0, 0), f, sign > 0 ? flat.clone().cross(f) : f.clone().cross(flat)),
        shoulder = now.at[of(`upperarm_${s}`)].clone();
      const to = up
        ? v(sign * (0.2 + 0.05 * Math.sin(a + sign)), 0.44 + 0.05 * Math.sin(a * 2 + sign), 0.08)
        : v(sign * 0.1, -0.34, 0.33);
      now.hand(
        s,
        sign,
        hold,
        shoulder.add(to.multiplyScalar(size).clampLength(reach * 0.3, reach * 0.97)),
        v(sign * 0.9, up ? 0 : -0.3, up ? 0.3 : -0.5),
      );
      now.step(s, v(sign * 0.12, 0.1 + shake * 0.6, -0.12 + long * 0.9), tip(-18), v(sign * 0.15, 1, 0.1));
    }
    return now.pose;
  };
};
bake(
  SLEDGE.lesson,
  Object.fromEntries(Object.entries(SLEDGE.acts).map(([act, one]) => [act, { ...one, speed: 0 }])) as Record<
    keyof typeof SLEDGE.acts,
    (typeof SLEDGE.acts)[keyof typeof SLEDGE.acts] & { speed: number }
  >,
  (body) => ({ pose: sitter(body) }),
  folk,
  out,
);
