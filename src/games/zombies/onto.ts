// @ts-nocheck
import { Quaternion, Vector3 } from "three";
import { rig } from "../../people/pose.ts";

const HANGS = 0.5,
  ZERO = new Vector3();
const hangs = (p, s) => p.chest.q.clone().invert().multiply(p[`clavicle_${s}`].q);
/** Puts one picture of a recording on a body. The recording gives the ways of the limbs, the body's own bones their length. `middle` is where the feet stand in the recording, `lift` moves it up. */
export const onto = (body) => {
  const { of, rest, arm, start, grip } = rig(body);
  return (p, { hangs: loose, tall, sole }, middle = ZERO, lift = 0) => {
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
    for (const [s, sign] of [
      ["l", 1],
      ["r", -1],
    ]) {
      const clavicle = of(`clavicle_${s}`),
        upper = of(`upperarm_${s}`),
        limb = (a, b) => p[`${b}_${s}`].p.clone().sub(p[`${a}_${s}`].p).normalize(),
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
