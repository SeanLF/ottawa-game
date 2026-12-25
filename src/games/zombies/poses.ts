import { Quaternion, Vector3 } from "three";
import frame from "../../people/bikes.json" with { type: "json" };
import { type Body, type Pose, rig } from "../../people/pose.ts";

export const ACTS = {
  lurch: { frames: 28, fps: 20, speed: 0.9, once: false },
  bitten: { frames: 30, fps: 12.5, speed: 0, once: true },
  turning: { frames: 24, fps: 16, speed: 0, once: false },
  rise: { frames: 30, fps: 12.5, speed: 0, once: true },
  lunge: { frames: 18, fps: 16, speed: 0, once: true },
  jolt: { frames: 10, fps: 16, speed: 0, once: true },
  drop: { frames: 20, fps: 16, speed: 0, once: true },
  lie: { frames: 2, fps: 1, speed: 0, once: false },
  wake: { frames: 30, fps: 15, speed: 0, once: true },
  struck: { frames: 24, fps: 16, speed: 0, once: true },
  holds: { frames: 24, fps: 9, speed: 0, once: false },
  duck: { frames: 16, fps: 14, speed: 0, once: true },
} as const;
export type Act = keyof typeof ACTS;
export const STANCE = 0.62;
type Triple = [number, number, number];
interface Arm { way: Triple; fingers: Triple; palm: Triple; pole: Triple }
interface Foot { at: Triple; tip: number; out: number; pole: Triple }
interface Stance { hips: Triple; low: Triple; chest: Triple; head: Triple; l: Arm; r: Arm; feet: { l: Foot; r: Foot } }
interface Solved { hips: Vector3; low: Quaternion; chest: Quaternion; head: Quaternion; arms: { way: Vector3; hold: Quaternion; pole: Vector3 }[]; feet: { ankle: Vector3; sole: Quaternion; pole: Vector3 }[] }

const RAD = Math.PI / 180, SIDES = [["l", 1], ["r", -1]] as const, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), v = ([x, y, z]: Triple) => new Vector3(x, y, z);
const facing = ([yaw, nod, roll]: Triple): Quaternion => new Quaternion().setFromAxisAngle(Y, yaw * RAD).multiply(new Quaternion().setFromAxisAngle(X, nod * RAD)).multiply(new Quaternion().setFromAxisAngle(Z, roll * RAD));
const ease = (a: number, b: number, u: number): number => { const t = Math.max(0, Math.min(1, (u - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number): number => a + (b - a) * t, wrap = (u: number): number => u - Math.floor(u);
const flat = (x: number, z: number, tip = 0, out = 0): Foot => ({ at: [x, 0, z], tip, out, pole: [x * 1.2, 0.25, 1] });
const REACHING: Arm = { way: [-0.03, -0.06, 0.47], fingers: [-0.1, -0.45, 0.85], palm: [0, -0.9, -0.4], pole: [0.6, -0.7, -0.2] }, LOW: Arm = { way: [0.02, -0.24, 0.37], fingers: [0.1, -0.7, 0.6], palm: [0.2, -0.6, -0.7], pole: [-0.7, -0.6, -0.4] };
const STILL: Stance = { hips: [0, -0.012, 0], low: [0, 0, 0], chest: [0, 3, 0], head: [0, 4, 0], l: { way: [0.1, -0.54, 0.03], fingers: [0, -1, 0.12], palm: [-1, 0, 0], pole: [0.5, -0.2, -0.8] }, r: { way: [-0.1, -0.54, 0.03], fingers: [0, -1, 0.12], palm: [1, 0, 0], pole: [-0.5, -0.2, -0.8] }, feet: { l: flat(0.1, 0.03), r: flat(-0.1, -0.02) } };
const HURT: Stance = { hips: [-0.05, -0.1, -0.06], low: [14, 6, -4], chest: [26, 24, -10], head: [30, 28, -14], l: { way: [-0.27, -0.12, 0.2], fingers: [-0.9, 0.35, 0.1], palm: [0, 0, -1], pole: [0.5, -0.7, 0.3] }, r: { way: [-0.06, -0.38, 0.24], fingers: [0.4, -0.5, 0.75], palm: [0.8, 0.2, -0.3], pole: [-0.7, -0.4, -0.4] }, feet: { l: flat(0.13, 0.2), r: flat(-0.12, -0.2, 20) } };
const KNEES: Stance = { hips: [0, 0, 0], low: [0, 14, 0], chest: [6, 52, 0], head: [4, 74, 6], l: { way: [-0.1, 0.06, 0.3], fingers: [-0.5, 0.55, -0.4], palm: [-0.6, 0, -0.8], pole: [0.8, -0.6, 0.2] }, r: { way: [0.1, 0.06, 0.3], fingers: [0.5, 0.55, -0.4], palm: [0.6, 0, -0.8], pole: [-0.8, -0.6, 0.2] }, feet: { l: flat(0.1, 0), r: flat(-0.1, 0) } };
const HIT: Partial<Stance> = { chest: [-24, -14, 8], head: [-30, -20, 10] };
const GRAB: Partial<Stance> = { chest: [0, 40, 0], head: [6, 14, 16] };
const BACK: Stance = { hips: [0.02, 0.12, -0.42], low: [4, -88, 0], chest: [6, -87, 4], head: [22, -80, 0], l: { way: [0.4, -0.05, 0.28], fingers: [0.85, -0.1, 0.4], palm: [0, 1, 0], pole: [0.4, 0.2, 0.9] }, r: { way: [-0.36, -0.05, -0.3], fingers: [-0.8, -0.1, -0.5], palm: [0, 1, 0], pole: [-0.4, 0.2, 0.9] }, feet: { l: flat(0.075, 0.985), r: flat(-0.065, 0.965) } };

const CLUTCH: Stance = { hips: [0.02, -0.12, -0.08], low: [4, 14, 0], chest: [8, 38, -4], head: [4, 34, -6], l: { way: [-0.14, -0.32, 0.15], fingers: [-0.9, -0.2, 0.15], palm: [0, 0, -1], pole: [0.8, -0.5, 0.1] }, r: { way: [0.13, -0.37, 0.15], fingers: [0.9, -0.2, 0.15], palm: [0, 0, -1], pole: [-0.8, -0.5, 0.1] }, feet: { l: flat(0.12, 0.14), r: flat(-0.12, -0.16, 12) } };
const HOLDS: Stance = { ...BACK, chest: [4, -84, 2], head: [10, -64, 0], l: { way: [-0.15, 0.13, 0.36], fingers: [-0.9, 0, 0.3], palm: [0, -1, 0], pole: [0.9, -0.2, 0.1] }, r: { way: [0.13, 0.12, 0.42], fingers: [0.9, 0, 0.3], palm: [0, -1, 0], pole: [-0.9, -0.2, 0.1] }, feet: { l: flat(0.1, 0.985), r: flat(-0.12, 0.62, 58) } };
const DUCK: Stance = { hips: [0, -0.34, -0.12], low: [0, 22, 0], chest: [0, 46, 0], head: [0, 60, 0], l: { way: [-0.1, 0.2, 0.17], fingers: [-0.6, 0.5, -0.3], palm: [0, -1, 0.2], pole: [0.8, -0.2, 0.5] }, r: { way: [0.1, 0.2, 0.17], fingers: [0.6, 0.5, -0.3], palm: [0, -1, 0.2], pole: [-0.8, -0.2, 0.5] }, feet: { l: flat(0.11, 0.1), r: flat(-0.11, -0.12, 16) } };

export const undead = (body: Body) => {
  const { of, rest, leg, arm, foot, start, grip } = rig(body), [thigh, shin] = leg("l"), reach = arm("l")[0] + arm("l")[1], size = reach / 0.56, tall = rest("pelvis").y, drop = tall - rest("thigh_l").y;
  const solve = (s: Stance, place: "stand" | "knees" | "back" = "stand"): Solved => ({
    hips: place === "stand" ? v([s.hips[0] * size, tall + s.hips[1] * size, s.hips[2] * size]) : place === "knees" ? v([0, 0.06 * size + thigh * Math.cos(58 * RAD) + drop, -thigh * Math.sin(58 * RAD)]) : v(s.hips).multiplyScalar(size),
    low: facing(s.low), chest: facing(s.chest), head: facing(s.head),
    arms: SIDES.map(([side, sign]) => { const { way, fingers, palm, pole } = s[side], f = v(fingers).normalize(), p = v(palm).addScaledVector(f, -v(palm).dot(f)).normalize(); return { way: v(way).multiplyScalar(size), hold: grip(side, sign, new Vector3(), f, sign > 0 ? p.cross(f) : f.clone().cross(p)).hold, pole: v(pole) }; }),
    feet: SIDES.map(([side, sign]) => {
      const { at, tip, out, pole } = s.feet[side], turned = facing([sign * out, 0, 0]);
      if (place === "knees") return { ankle: v([sign * 0.1 * size, 0.075 * size, -shin * 0.995]), sole: facing([-sign * 6, 152, 0]), pole: v([0, -0.2, 1]) };
      if (place === "back") return { ankle: v([at[0] * size, 0.07 * size, s.hips[2] * size + (thigh + shin) * at[2]]), sole: facing([sign * 20, tip - 58, 0]), pole: v([sign * 0.04, 1, 0.1]) };
      const { turn, sole } = foot(side, tip * RAD);
      return { ankle: v([at[0] * size, frame.sole + at[1], at[2] * size]).sub(sole.applyQuaternion(turned)), sole: turned.multiply(turn), pole: v(pole) };
    }),
  });
  const between = (a: Solved, b: Solved, t: number): Solved => ({
    hips: a.hips.clone().lerp(b.hips, t), low: a.low.clone().slerp(b.low, t), chest: a.chest.clone().slerp(b.chest, t), head: a.head.clone().slerp(b.head, t),
    arms: a.arms.map((one, k) => ({ way: one.way.clone().lerp(b.arms[k].way, t), hold: one.hold.clone().slerp(b.arms[k].hold, t), pole: one.pole.clone().lerp(b.arms[k].pole, t) })),
    feet: a.feet.map((one, k) => ({ ankle: one.ankle.clone().lerp(b.feet[k].ankle, t), sole: one.sole.clone().slerp(b.feet[k].sole, t), pole: one.pole.clone().lerp(b.feet[k].pole, t) })),
  });
  const show = (s: Solved): Pose => {
    const now = start();
    now.trunk(s.hips, s.low, (share) => s.low.clone().slerp(s.chest, share));
    now.head(s.head);
    SIDES.forEach(([side, sign], k) => {
      const { way, hold, pole } = s.arms[k], shoulder = now.at[of(`upperarm_${side}`)], long = way.length(), goal = way.clone().setLength(Math.max(reach * 0.42, Math.min(reach * 0.985, long))), wrist = shoulder.clone().add(goal);
      wrist.y = Math.max(0.05, wrist.y);
      now.hand(side, sign, hold, wrist, pole);
      now.step(side, s.feet[k].ankle, s.feet[k].sole, s.feet[k].pole);
    });
    return now.pose;
  };
  const walking = (u: number): Stance => {
    const { frames, fps, speed } = ACTS.lurch, along = (speed * (frames / fps) * STANCE) / size, sway = Math.sin((u + 0.06) * Math.PI * 2), slow = Math.sin(u * Math.PI * 2 + 0.8);
    const tread = (own: number, x: number, drags: boolean): Foot => {
      const from = along * 0.52, out = drags ? 26 : 6;
      if (own < STANCE) return { ...flat(x, from - (along * own) / STANCE, drags ? 0 : 8 * ease(0.5, STANCE, own), out) };
      const w = (own - STANCE) / (1 - STANCE), up = Math.sin(Math.PI * w);
      return { at: [x * (1 + (drags ? 0.35 : 0.1) * up), (drags ? 0.02 : 0.075) * up, mix(from - along, from, ease(0, 0.95, w))], tip: (drags ? 14 : 30) * Math.sin(Math.PI * Math.min(1, w * 1.25)), out, pole: [x * (drags ? 2.4 : 1.2), 0.25, 1] };
    };
    return {
      hips: [0.055 * sway, -0.075 - 0.022 * Math.cos(u * Math.PI * 4) - 0.02 * Math.max(0, -sway), -0.05], low: [7 * slow, 8, 4 * sway], chest: [-6 * slow, 21 + 3 * slow, -9 - 5 * sway], head: [9 + 5 * slow, 10 + 4 * sway, 19 + 4 * slow],
      l: { ...REACHING, way: [REACHING.way[0], REACHING.way[1] + 0.035 * sway, REACHING.way[2] + 0.02 * slow] }, r: { ...LOW, way: [LOW.way[0] - 0.03 * slow, LOW.way[1] - 0.04 * sway, LOW.way[2]] }, feet: { l: tread(wrap(u), 0.1, false), r: tread(wrap(u + 0.5), -0.11, true) },
    };
  };
  const still = solve(STILL), hurt = solve(HURT), knees = solve(KNEES, "knees"), first = walking(0), lurch = solve(first), back = solve(BACK, "back"), clutch = solve(CLUTCH), holds = solve(HOLDS, "back"), duck = solve(DUCK), hit = solve({ ...first, ...HIT }), grab = solve({ ...first, ...GRAB, r: { ...REACHING, way: [-REACHING.way[0], REACHING.way[1], REACHING.way[2]], fingers: [0.1, -0.45, 0.85], pole: [-0.6, -0.7, -0.2] } });
  const pose = (name: Act, k: number): Pose => {
    const { frames } = ACTS[name], u = k / frames;
    if (name === "lurch") return show(solve(walking(u)));
    if (name === "bitten") { const falls = ease(0.55, 0.95, u); return show(falls > 0 ? between(hurt, knees, falls) : between(still, hurt, ease(0, 0.2, u) * (1 - 0.18 * Math.sin(ease(0.2, 0.55, u) * Math.PI * 2)))); }
    if (name === "turning") { const s = between(knees, knees, 0), shake = Math.sin(u * Math.PI * 2 * 3), heave = Math.sin(u * Math.PI * 2); s.chest.multiply(facing([2.5 * shake, 7 * heave, 2 * shake])); s.head.multiply(facing([5 * shake, 9 * heave, 4 * shake])); return show(s); }
    if (name === "rise") return show(u < 0.55 ? between(knees, hurt, ease(0.05, 0.55, u)) : between(hurt, lurch, ease(0.55, 1, u)));
    if (name === "lunge") return show(between(lurch, grab, ease(0, 0.4, u) - ease(0.62, 1, u)));
    if (name === "jolt") return show(between(lurch, hit, ease(0, 0.25, u) - ease(0.4, 1, u)));
    if (name === "drop") { const s = between(lurch, back, ease(0.12, 0.92, u) ** 1.5), jerk = ease(0, 0.12, u) - ease(0.12, 0.5, u); s.head.multiply(facing([0, -18 * jerk, 0])); return show(s); }
    if (name === "wake") return show(u < 0.5 ? between(back, knees, ease(0, 0.5, u)) : between(knees, still, ease(0.5, 1, u)));
    if (name === "struck") return show(u < 0.35 ? between(still, clutch, ease(0, 0.25, u)) : between(clutch, holds, ease(0.35, 0.95, u) ** 1.4));
    if (name === "holds") { const s = between(holds, holds, 0), pain = Math.sin(u * Math.PI * 2); s.chest.multiply(facing([0, 2.5 * pain, 0])); s.head.multiply(facing([7 * pain, 4 * Math.sin(u * Math.PI * 4), 0])); s.arms.forEach(({ way }) => { way.y += 0.012 * pain * size; }); return show(s); }
    if (name === "duck") return show(between(still, duck, ease(0, 0.3, u) - 0.5 * ease(0.8, 1, u)));
    return show(back);
  };
  return { pose, of };
};
