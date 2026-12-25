import { Matrix4, Quaternion, Vector3 } from "three";
import { type Body, rig } from "../../people/pose.ts";

export const AIMED = { eye: [0, 0.075, 0.085], grip: [0, -0.115, 0.46] } as const;
type Triple = readonly [number, number, number];
interface Held { spot: Triple; fingers: Triple; palm: Triple; elbow: Triple; curl: Record<string, Triple>; thumb: Triple }
const RIGHT: Held = { spot: [-0.002, 0.002, -0.002], fingers: [0.0, 0.04, 1], palm: [1, 0, 0.05], elbow: [-0.3, -1, -0.1], curl: { index: [12, 42, 18], middle: [58, 70, 50], ring: [60, 72, 50], pinky: [62, 72, 50] }, thumb: [16, 18, 10] };
const LEFT: Held = { spot: [0.03, -0.018, 0.014], fingers: [-0.14, -0.2, 0.95], palm: [-1, 0.04, -0.05], elbow: [0.3, -1, -0.1], curl: { index: [46, 58, 34], middle: [46, 58, 36], ring: [48, 60, 36], pinky: [50, 60, 36] }, thumb: [6, 8, 4] };
const RAD = Math.PI / 180, v = (t: Triple) => new Vector3(...t), still = new Quaternion();
export const armed = (body: Body) => {
  const { of, rest, arm, start, grip } = rig(body), size = (arm("l")[0] + arm("l")[1]) / 0.56, eye = rest("head").clone().add(v(AIMED.eye).multiplyScalar(size)), held = eye.clone().add(v(AIMED.grip).multiplyScalar(size)), now = start();
  now.trunk(rest("pelvis").clone(), still, () => still);
  const place = body.names.map((_, k) => new Matrix4().makeTranslation(body.rest[k])), put = (k: number, at: Vector3, turn: Quaternion): void => { place[k].compose(at, turn, new Vector3(1, 1, 1)); };
  for (const [s, sign, how] of [["l", 1, LEFT], ["r", -1, RIGHT]] as const) {
    const f = v(how.fingers).normalize(), p = v(how.palm).addScaledVector(f, -v(how.palm).dot(f)).normalize(), { hold, wrist } = grip(s, sign, held.clone().add(v(how.spot).multiplyScalar(size)), f, sign > 0 ? p.clone().cross(f) : f.clone().cross(p)), shoulder = now.at[of(`upperarm_${s}`)], way = wrist.clone().sub(shoulder), most = (arm(s)[0] + arm(s)[1]) * 0.99;
    now.hand(s, sign, hold, way.length() > most ? shoulder.clone().add(way.setLength(most)) : wrist, v(how.elbow));
    for (const bone of ["clavicle", "upperarm", "lowerarm", "hand"]) { const k = of(`${bone}_${s}`); put(k, now.at[k], now.turn[k]); }
    const hand = of(`hand_${s}`), across = rest(`index_01_${s}`).clone().sub(rest(`pinky_01_${s}`)).normalize(), inward = rest(`middle_01_${s}`).clone().sub(rest(`hand_${s}`)).cross(across).multiplyScalar(sign).normalize();
    for (const [finger, curl] of Object.entries({ ...how.curl, thumb: how.thumb })) {
      let up = hand, turn = now.turn[hand].clone(), at = now.at[hand].clone();
      for (const link of ["metacarpal", "01", "02", "03"]) {
        const k = of(`${finger}_${link}_${s}`);
        if (k < 0) continue;
        at = body.rest[k].clone().sub(body.rest[up]).applyQuaternion(turn).add(at);
        if (link !== "metacarpal") {
          const n = Number(link) - 1, next = of(`${finger}_0${n + 2}_${s}`), along = (next < 0 ? body.rest[k].clone().sub(body.rest[up]) : body.rest[next].clone().sub(body.rest[k])).normalize();
          turn = turn.clone().multiply(new Quaternion().setFromAxisAngle(along.clone().cross(inward).normalize(), curl[n] * RAD));
        }
        put(k, at, turn);
        up = k;
      }
    }
  }
  const moved = place.map((m, k) => m.clone().multiply(new Matrix4().makeTranslation(body.rest[k].clone().negate())));
  return { of, eye, held, size, moved, bones: ["l", "r"].flatMap((s) => ["clavicle", "upperarm", "lowerarm", "hand"].map((b) => of(`${b}_${s}`))) };
};
