import { Quaternion, Vector3 } from "three";
import { type Body, rig } from "../../../life/people/pose.ts";

interface Joint {
  p: Vector3;
  q: Quaternion;
}
export type RecordedPose = Record<string, Joint>;
const HANGS = 0.5,
  ZERO = new Vector3();
const hangs = (p: RecordedPose, s: string) => p.chest.q.clone().invert().multiply(p[`clavicle_${s}`].q);
export const onto = (body: Body) => {
  const { of, rest, arm, start, grip } = rig(body);
  return (
    p: RecordedPose,
    { hangs: loose, tall, sole }: { hangs: RecordedPose; tall: number; sole: number },
    middle: Vector3 = ZERO,
    lift = 0,
  ) => {
    const now = start(),
      scale = rest("pelvis").y / tall,
      chain = [p.pelvis.q, p.low.q, p.mid.q, p.chest.q],
      hips = p.pelvis.p
        .clone()
        .sub(middle)
        .multiplyScalar(scale)
        .setY(rest("pelvis").y + (p.pelvis.p.y + lift - tall) * scale);
    now.trunk(hips, p.pelvis.q, (share) => {
      const t = share * 3,
        k = Math.min(2, Math.floor(t));
      return chain[k].clone().slerp(chain[k + 1], t - k);
    });
    now.head(p.head.q);
    const sides: [string, number][] = [
      ["l", 1],
      ["r", -1],
    ];
    for (const [s, sign] of sides) {
      const clavicle = of(`clavicle_${s}`),
        upper = of(`upperarm_${s}`),
        limb = (a: string, b: string) => p[`${b}_${s}`].p.clone().sub(p[`${a}_${s}`].p).normalize(),
        [high, fore] = arm(s);
      now.turn[clavicle]
        .copy(now.turn[of("spine_05")])
        .multiply(hangs(p, s))
        .multiply(new Quaternion().slerp(hangs(loose, s), HANGS).invert());
      now.at[upper]
        .copy(body.rest[upper])
        .sub(body.rest[clavicle])
        .applyQuaternion(now.turn[clavicle])
        .add(now.at[clavicle]);
      const wrist = now.at[upper]
          .clone()
          .addScaledVector(limb("upperarm", "lowerarm"), high)
          .addScaledVector(limb("lowerarm", "hand"), fore),
        way = wrist.clone().sub(now.at[upper]).normalize(),
        pole = limb("upperarm", "lowerarm");
      pole
        .addScaledVector(way, -pole.dot(way))
        .normalize()
        .addScaledVector(new Vector3(sign * 0.3, -0.4, -1), 0.12);
      const turn = p[`hand_${s}`].q;
      now.hand(
        s,
        sign,
        grip(s, sign, ZERO, new Vector3(sign, 0, 0).applyQuaternion(turn), new Vector3(0, 0, 1).applyQuaternion(turn))
          .hold,
        wrist,
        pole,
      );
      const [hip, knee, ankle] = ["thigh", "calf", "foot"].map((n) => p[`${n}_${s}`].p),
        down = ankle.clone().sub(hip).normalize(),
        front = knee.clone().sub(hip);
      now.step(
        s,
        ankle
          .clone()
          .sub(middle)
          .multiplyScalar(scale)
          .setY(rest(`foot_${s}`).y + Math.max(0, ankle.y + lift - sole) * scale),
        p[`foot_${s}`].q,
        front
          .addScaledVector(down, -front.dot(down))
          .normalize()
          .addScaledVector(new Vector3(sign * 0.1, 0, 1), 0.12),
      );
    }
    return now;
  };
};
