// @ts-nocheck
import { Vector3 } from "three";
import frame from "../../people/bikes.json" with { type: "json" };
import { bake } from "../../people/bakes.ts";
import { rig } from "../../people/pose.ts";
import { facing } from "../../people/stance.ts";
import { CARVER, swung } from "./carver.ts";

/** The one who carves: the chisel stays on the ice in the left hand, the mallet in the right hand swings back and strikes it. Run: node src/events/ice/moves.ts <folder of the models> <out folder> */
const [folk, out] = process.argv.slice(2),
  v = (x, y, z) => new Vector3(x, y, z),
  { frames, fps } = CARVER;
const carver = (body) => {
  const { of, rest, arm, foot, start, grip } = rig(body),
    reach = arm("l")[0] + arm("l")[1],
    size = reach / 0.56,
    tall = rest("pelvis").y;
  return (k) => {
    const now = start(),
      b = swung(k / frames),
      look = Math.max(0, k / frames - 0.75) * 4,
      low = facing([10, 0, 0]),
      top = facing([12 - 14 * b, 9, 0]);
    now.trunk(v(0.02, tall - 0.03, 0.02), low, (share) => low.clone().slerp(top, share));
    now.head(facing([-6 + 10 * Math.sin(look * Math.PI), 13, 0]));
    const hands = [
      ["l", 1, v(-0.02, -0.1, 0.4), v(-0.85, 0.35, 0.3), v(-0.15, -0.25, 1), v(0.7, -0.8, 0)],
      [
        "r",
        -1,
        v(0.13 - 0.2 * b, -0.05 + 0.3 * b, 0.27 - 0.1 * b),
        v(0.55, 0.15 + 0.5 * b, 0.8 - 0.5 * b),
        v(0.4, -0.55, -0.4 + 0.2 * b),
        v(-0.9, -0.5, -0.2),
      ],
    ];
    for (const [s, sign, at, fingers, palm, elbow] of hands) {
      const f = fingers.clone().normalize(),
        flat = palm.clone().addScaledVector(f, -palm.dot(f)).normalize(),
        { hold } = grip(s, sign, v(0, 0, 0), f, sign > 0 ? flat.clone().cross(f) : f.clone().cross(flat)),
        { turn, sole } = foot(s, 0);
      now.hand(
        s,
        sign,
        hold,
        now.at[of(`upperarm_${s}`)].clone().add(
          at
            .clone()
            .multiplyScalar(size)
            .clampLength(reach * 0.3, reach * 0.985),
        ),
        elbow,
      );
      now.step(s, v(sign * 0.13 * size, frame.sole, sign * 0.12).sub(sole), turn, v(sign * 0.12, 0.25, 1));
    }
    return now.pose;
  };
};
bake(
  CARVER.lesson,
  { [CARVER.does]: { frames, fps, speed: 0 } },
  (body) => {
    const pose = carver(body);
    return { pose: (_, k) => pose(k) };
  },
  folk,
  out,
);
