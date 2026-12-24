import { Matrix4, Quaternion, Vector3 } from "three";
import frame from "./bikes.json" with { type: "json" };

export type Fit = keyof typeof frame.fits;
export interface Body { names: string[]; parents: number[]; rest: Vector3[] }
export interface Pose { at: Vector3[]; turn: Quaternion[]; raise: number; bend: { knee: number; elbow: number } }
const UP = new Vector3(0, 1, 0), AHEAD = new Vector3(0, 0, 1), LEFT = new Vector3(1, 0, 0), RAD = Math.PI / 180;
const SIT = new Vector3(0, -0.098, 0.04), KNEE = 30 * RAD, SPINE = ["spine_01", "spine_02", "spine_03", "spine_04", "spine_05"], SIDES = [["l", 1], ["r", -1]] as const;
const v = (a: readonly number[]) => new Vector3(a[0], a[1], a[2]);
const basis = (way: Vector3, hint: Vector3) => { const z = way.clone().normalize(), x = hint.clone().addScaledVector(z, -hint.dot(z)).normalize(); return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, z.clone().cross(x), z)); };
const turnTo = (from: Vector3, hint: Vector3, to: Vector3, pole: Vector3) => basis(to, pole).multiply(basis(from, hint).invert());
const pitch = (a: number) => new Quaternion().setFromAxisAngle(LEFT, a);
export const joint = (from: Vector3, to: Vector3, a: number, b: number, pole: Vector3): Vector3 => {
  const way = to.clone().sub(from), far = Math.min(way.length(), (a + b) * 0.9995), along = way.normalize(), s = (a * a - b * b + far * far) / (2 * far), out = Math.sqrt(Math.max(0, a * a - s * s)), side = pole.clone().addScaledVector(along, -pole.dot(along)).normalize();
  return from.clone().addScaledVector(along, s).addScaledVector(side, out);
};
export const pedalAt = (fit: Fit, crank: number, side: 1 | -1): Vector3 => { const [y, z] = frame.fits[fit].bottom, a = crank + (side > 0 ? 0 : Math.PI); return new Vector3(side * frame.pedal, y + Math.cos(a) * frame.crank, z + Math.sin(a) * frame.crank); };
export const seatAt = (fit: Fit, raise: number): Vector3 => { const [y, z] = frame.fits[fit].bottom, a = frame.seatAngle * RAD; return new Vector3(0, y + Math.sin(a) * raise, z - Math.cos(a) * raise); };
export const STOP = 200 * RAD;
const heel = (spin: number): number => (12 - 9 * Math.cos(spin - 0.6)) * RAD;

export const skeleton = (body: Body) => {
  const of = (name: string) => body.names.indexOf(name), rest = (name: string) => body.rest[of(name)], gap = (a: string, b: string) => rest(b).clone().sub(rest(a));
  const leg = (s: string) => [gap(`thigh_${s}`, `calf_${s}`).length(), gap(`calf_${s}`, `foot_${s}`).length()] as const, arm = (s: string) => [gap(`upperarm_${s}`, `lowerarm_${s}`).length(), gap(`lowerarm_${s}`, `hand_${s}`).length()] as const;
  const foot = (s: string, tip: number) => { const toe = gap(`foot_${s}`, `ball_${s}`), yaw = new Quaternion().setFromAxisAngle(UP, -Math.atan2(toe.x, toe.z) * 0.8), turn = pitch(tip).multiply(yaw), sole = new Vector3(toe.x, -rest(`foot_${s}`).y - frame.sole, toe.z * 0.92); return { turn, sole: sole.applyQuaternion(turn) }; };
  const raiseFor = (fit: Fit): number => {
    const [a, b] = leg("l"), reach = Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(KNEE)), low = pedalAt(fit, Math.PI, 1).sub(foot("l", heel(Math.PI)).sole), miss = (raise: number) => { const hip = seatAt(fit, raise).sub(SIT).add(gap("pelvis", "thigh_l")); return Math.hypot(hip.y - low.y, hip.z - low.z) - reach; };
    let lo = 0.4, hi = 0.95;
    for (let k = 0; k < 40; k += 1) { const mid = (lo + hi) / 2; if (miss(mid) < 0) lo = mid; else hi = mid; }
    return lo;
  };
  const pose = (fit: Fit, crank: number, down = 0): Pose => {
    const own = frame.fits[fit], raise = raiseFor(fit), at = body.rest.map((p) => p.clone()), turn = body.rest.map(() => new Quaternion()), bend = { knee: Math.PI, elbow: Math.PI };
    const set = (name: string, q: Quaternion, p?: Vector3) => { const k = of(name); if (k < 0) return; turn[k].copy(q); at[k].copy(p ?? body.rest[k].clone().sub(body.rest[body.parents[k]]).applyQuaternion(turn[body.parents[k]]).add(at[body.parents[k]])); };
    const [a, b] = leg("l"), seated = seatAt(fit, raise).sub(SIT), stood = new Vector3(0.07, a + b + rest("foot_l").y - 0.035, own.stand), hips = seated.clone().lerp(stood, down);
    hips.y += Math.sin(down * Math.PI) * 0.03;
    const trunk = (lean: number) => {
      set("pelvis", pitch(lean * (0.55 - 0.3 * down)), hips);
      SPINE.forEach((name, k) => { set(name, pitch(lean * (0.55 - 0.3 * down) + lean * (0.45 + 0.1 * down) * (k + 1) / SPINE.length)); });
      for (const [s] of SIDES) { const chest = turn[of("spine_05")]; set(`clavicle_${s}`, chest); set(`upperarm_${s}`, chest); }
    };
    const wrists = SIDES.map(([s, sign]) => {
      const mirror = (p: readonly number[]) => new Vector3(p[0] * sign, p[1], p[2]), fingers = gap(`hand_${s}`, `middle_01_${s}`), across = gap(`pinky_01_${s}`, `index_01_${s}`), hold = turnTo(fingers, across, mirror(own.fingers), mirror(own.across)), palm = fingers.clone().multiplyScalar(0.86).add(fingers.clone().cross(across).multiplyScalar(sign).normalize().multiplyScalar(0.03));
      return { s, sign, hold, wrist: mirror(own.grip).sub(palm.applyQuaternion(hold)) };
    });
    let lo = own.lean[0] * RAD, hi = own.lean[1] * RAD;
    const want = (arm("l")[0] + arm("l")[1]) * own.arm;
    for (let k = 0; k < 24; k += 1) { const mid = (lo + hi) / 2; trunk(mid); if (at[of("upperarm_l")].distanceTo(wrists[0].wrist) > want) lo = mid; else hi = mid; }
    trunk(lo);
    const gaze = own.gaze * RAD, chest = turn[of("spine_05")];
    set("neck_01", chest.clone().slerp(pitch(gaze), 0.35));
    set("neck_02", chest.clone().slerp(pitch(gaze), 0.7));
    set("head", pitch(gaze));
    body.names.forEach((name, k) => { if (body.parents[k] === of("head")) set(name, turn[of("head")]); });
    for (const { s, sign, hold, wrist } of wrists) {
      const [up, fore] = arm(s), shoulder = at[of(`upperarm_${s}`)].clone(), pole = new Vector3(sign * (0.75 - 0.5 * down), -0.75, -0.35 - 0.5 * down), elbow = joint(shoulder, wrist, up, fore, pole), upper = gap(`upperarm_${s}`, `lowerarm_${s}`), lower = gap(`lowerarm_${s}`, `hand_${s}`), out = new Vector3(sign, 0.3, -0.6);
      const high = turnTo(upper, out, elbow.clone().sub(shoulder), out.clone().applyQuaternion(chest)), swing = turnTo(lower, out, wrist.clone().sub(elbow), out.clone().applyQuaternion(high));
      const roll = turnTo(lower, gap(`pinky_01_${s}`, `index_01_${s}`), wrist.clone().sub(elbow), gap(`pinky_01_${s}`, `index_01_${s}`).applyQuaternion(hold));
      set(`upperarm_${s}`, high);
      set(`lowerarm_${s}`, swing.slerp(roll, 0.6), elbow);
      set(`hand_${s}`, hold, wrist);
      bend.elbow = Math.min(bend.elbow, shoulder.sub(elbow).angleTo(wrist.clone().sub(elbow)));
    }
    for (const [s, sign] of SIDES) {
      set(`thigh_${s}`, turn[of("pelvis")]);
      const spin = crank + (sign > 0 ? 0 : Math.PI), tip = heel(spin), planted = sign > 0 ? down : 0, { turn: sole, sole: under } = foot(s, tip * (1 - planted)), pedal = pedalAt(fit, crank, sign), ground = new Vector3(0.24, frame.sole, 0.2), hip = at[of(`thigh_${s}`)].clone(), [thigh, shin] = leg(s);
      const goal = pedal.lerp(ground, planted).add(new Vector3(sign * Math.sin(planted * Math.PI) * 0.06, 0, 0)).sub(under), ankle = goal.clone(), far = goal.distanceTo(hip);
      if (far > thigh + shin) ankle.sub(hip).multiplyScalar((thigh + shin) * 0.9995 / far).add(hip);
      const pole = new Vector3(sign * 0.1, 0.25, 1), knee = joint(hip, ankle, thigh, shin, pole);
      set(`thigh_${s}`, turnTo(gap(`thigh_${s}`, `calf_${s}`), AHEAD, knee.clone().sub(hip), pole), hip);
      set(`calf_${s}`, turnTo(gap(`calf_${s}`, `foot_${s}`), AHEAD, ankle.clone().sub(knee), pole), knee);
      set(`foot_${s}`, sole, ankle);
      bend.knee = Math.min(bend.knee, hip.sub(knee).angleTo(ankle.clone().sub(knee)));
    }
    return { at, turn, raise, bend };
  };
  return { pose, raiseFor, of, foot };
};
export const cell = (body: Body, { at, turn }: Pose, k: number): number[] => { const m = new Matrix4().makeRotationFromQuaternion(turn[k]), t = at[k].clone().sub(body.rest[k].clone().applyQuaternion(turn[k])), e = m.elements; return [e[0], e[4], e[8], t.x, e[1], e[5], e[9], t.y, e[2], e[6], e[10], t.z]; };
