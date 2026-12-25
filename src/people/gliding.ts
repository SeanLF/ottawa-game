import { Quaternion, Vector3 } from "three";
import frame from "./bikes.json" with { type: "json" };
import { type Body, type Pose, rig } from "./pose.ts";
import { ease, facing, mix, type Triple } from "./stance.ts";

/** Riders who stand: on a kick scooter, a floating board, a wheel between two pads. Each has a way to wait with a foot on the ground. */
export const ACTS = {
  scoots: { frames: 60, fps: 15, speed: 4.4 }, "scoots-stop": { frames: 20, fps: 5, speed: 0 },
  boards: { frames: 40, fps: 10, speed: 5 }, "boards-stop": { frames: 20, fps: 5, speed: 0 },
  wheels: { frames: 40, fps: 10, speed: 4.6 }, "wheels-stop": { frames: 20, fps: 5, speed: 0 },
} as const;
export type Act = keyof typeof ACTS;
export const DECK = { scoots: 0.112, boards: 0.068, wheels: 0.182 }, BAR = { x: 0.195, y: 1.045, z: 0.385 };
const RAD = Math.PI / 180, SIDES = [["l", 1], ["r", -1]] as const, v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z), KICK = 0.36, REAR = -0.1, TOES = -0.055;
interface Tread { at: Triple; out: number; tip: number }

export const glider = (body: Body) => {
  const { of, rest, leg, arm, foot, start, grip } = rig(body), size = (arm("l")[0] + arm("l")[1]) / 0.56, tall = leg("l")[0] + leg("l")[1], drop = rest("pelvis").y - rest("thigh_l").y;
  const planted = (now: ReturnType<typeof start>, s: string, { at, out, tip }: Tread, knee: Vector3, turned = 0): void => { const { turn, sole } = foot(s, tip * RAD), way = facing([turned + out, 0, 0]); now.step(s, v(at[0], at[1] + frame.sole, at[2]).sub(sole.applyQuaternion(way)), way.multiply(turn), knee); };
  const scooting = (u: number, waits: boolean): Pose => {
    const now = start(), own = waits ? 0 : u / KICK, kicks = own < 1 && !waits, dips = kicks ? Math.sin(Math.PI * own) : 0, sway = Math.sin(u * Math.PI * 2), deck = DECK.scoots;
    const rear: Tread = waits ? { at: [-0.17, 0, 0.06], out: -12, tip: 0 } : !kicks ? { at: [-0.012, deck, REAR], out: -16, tip: 0 }
      : own < 0.3 ? { at: [mix(-0.012, -0.15, ease(0, 0.3, own)), mix(deck, 0.012, ease(0.05, 0.3, own)), mix(REAR, 0.24, ease(0, 0.28, own))], out: -8, tip: -6 * ease(0, 0.3, own) }
      : own < 0.62 ? { at: [-0.15, 0.004, mix(0.24, -0.42, (own - 0.3) / 0.32)], out: -4, tip: 34 * ease(0.42, 0.62, own) }
      : { at: [mix(-0.15, -0.012, ease(0.62, 0.95, own)), mix(0.004, deck, ease(0.62, 0.9, own)) + 0.07 * Math.sin(Math.PI * ease(0.62, 1, own)), mix(-0.42, REAR, ease(0.62, 0.97, own))], out: -10, tip: 34 * (1 - ease(0.62, 0.95, own)) };
    const hips = v((waits ? -0.05 : 0.012) + 0.006 * sway, (waits ? 0.06 : deck) + (tall + drop + rest("foot_l").y) * (0.985 - 0.045 * dips) - 0.05, -0.1 + 0.05 * dips), hands = SIDES.map(([s, sign]) => ({ s, sign, ...grip(s, sign, v(sign * BAR.x, BAR.y, BAR.z), v(sign * -0.12, -0.12, 0.98), v(sign * -1, -0.05, -0.12)) })), most = (arm("l")[0] + arm("l")[1]) * 0.97;
    for (let bow = waits ? 3 : 7 + 9 * dips; bow < 40; bow += 0.5) {
      now.trunk(hips, facing([0, 2 + 5 * dips, 0]), (share) => new Quaternion().slerp(facing([0, bow, 0]), share));
      if (hands.every(({ s, wrist }) => now.at[of(`upperarm_${s}`)].distanceTo(wrist) < most)) break;
    }
    now.head(facing([2 * sway, 3 - 2 * dips, 0]));
    for (const { s, sign, hold, wrist } of hands) { now.hand(s, sign, hold, wrist, v(sign * 0.7, -0.8, -0.35)); }
    planted(now, "l", { at: [0.014, deck, 0.17], out: 5, tip: 0 }, v(0.1, 0.25, 1));
    planted(now, "r", rear, v(-0.14, 0.25, 1));
    return now.pose;
  };
  const sideways = (name: "boards" | "wheels", u: number, waits: boolean): Pose => {
    const now = start(), deck = DECK[name], wide = name === "wheels" ? 0.27 : 0.24, slow = Math.sin(u * Math.PI * 2), soft = Math.sin(u * Math.PI * 4), turned = -74;
    const hips = v(waits ? -0.03 : 0.01 * slow, (waits ? 0 : deck) + (tall + drop + rest("foot_l").y) * (waits ? 0.93 : 0.955 + 0.006 * soft) - 0.04, waits ? 0.05 : 0.012 * soft), chest = facing([turned + 26, 7 + 2 * slow, 0]);
    now.trunk(hips, facing([turned, 3, 0]), (share) => facing([turned, 3, 0]).slerp(chest, share));
    now.head(facing([-8 + 3 * slow, 3, 0]));
    for (const [s, sign] of SIDES) {
      const shoulder = now.at[of(`upperarm_${s}`)].clone(), way = v(0.03, -0.42, sign * 0.2).add(v(0, 0.02 * soft, 0.02 * slow)).multiplyScalar(size), out = v(0.12, -0.75, sign * 0.5), { hold } = grip(s, sign, v(0, 0, 0), out.clone().normalize(), v(-1, 0, 0).multiplyScalar(-sign));
      now.hand(s, sign, hold, shoulder.add(way), v(-0.5, -0.3, sign * 0.3));
    }
    planted(now, "l", { at: [TOES, deck, wide], out: 14, tip: 0 }, v(-1, 0.2, 0.35), turned);
    planted(now, "r", waits ? { at: [-0.27, 0, -wide * 0.7], out: -6, tip: 0 } : { at: [TOES, deck, -wide], out: -10, tip: 0 }, v(-1, 0.2, -0.3), turned);
    return now.pose;
  };
  const pose = (name: Act, k: number): Pose => {
    const u = k / ACTS[name].frames, [kind, stop] = name.split("-"), waits = stop === "stop";
    return kind === "scoots" ? scooting(u, waits) : sideways(kind as "boards" | "wheels", u, waits);
  };
  return { pose, of };
};
