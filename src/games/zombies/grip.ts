import { Matrix4, Quaternion, Vector3 } from "three";
import { type Body, rig } from "../../people/pose.ts";

const EYE = [0, 0.075, 0.085] as const;
type Triple = readonly [number, number, number];
interface Held {
  spot: Triple;
  fingers: Triple;
  palm: Triple;
  elbow: Triple;
  curl: Record<string, Triple>;
  thumb: Triple /** Degrees by which the thumb stands off from the fingers, in the plane of the palm. */;
  stands?: number;
}
const RIGHT: Held = {
  spot: [-0.002, 0.002, -0.002],
  fingers: [0.0, 0.04, 1],
  palm: [1, 0, 0.05],
  elbow: [-0.3, -1, -0.1],
  curl: { index: [12, 42, 18], middle: [58, 70, 50], ring: [60, 72, 50], pinky: [62, 72, 50] },
  thumb: [16, 18, 10],
};
const LEFT: Held = {
  spot: [0.03, -0.018, 0.014],
  fingers: [-0.14, -0.2, 0.95],
  palm: [-1, 0.04, -0.05],
  elbow: [0.3, -1, -0.1],
  curl: { index: [46, 58, 34], middle: [46, 58, 36], ring: [48, 60, 36], pinky: [50, 60, 36] },
  thumb: [6, 8, 4],
};
/** The left hand lies under the wood in front, palm up, and the stock stands at the right shoulder. */
const NECK: Held = {
  spot: [-0.002, -0.004, -0.004],
  fingers: [0.06, 0.12, 1],
  palm: [1, 0.12, 0.05],
  elbow: [-0.75, -1, -0.15],
  curl: { index: [16, 44, 20], middle: [54, 66, 46], ring: [58, 70, 48], pinky: [60, 70, 48] },
  thumb: [18, 26, 14],
};
const under = (far: number): Held => ({
  spot: [0.012, 0.012, far],
  fingers: [-0.5, 0.12, 0.86],
  palm: [-0.25, 1, 0.05],
  elbow: [0.45, -1, -0.05],
  curl: { index: [38, 48, 30], middle: [42, 52, 32], ring: [44, 54, 34], pinky: [44, 54, 34] },
  thumb: [10, 10, 6],
});
/** A finger gun: the first finger is the barrel, the thumb the hammer. */
const FINGER: Held = {
  ...RIGHT,
  curl: { index: [2, 4, 3], middle: [76, 88, 56], ring: [80, 90, 56], pinky: [80, 88, 56] },
  thumb: [0, 0, 0],
  stands: 46,
};
/** How a weapon is held: where its grip is, seen from the eye, and what each hand does. */
export const HOLDS: Record<
  "short" | "long" | "finger",
  {
    grip: Triple;
    right: Held;
    left: Held /** Where a shot throws the grip, and how far it lifts the muzzle, in degrees. */;
    throws: Triple;
    lifts: number;
  }
> = {
  short: { grip: [0, -0.115, 0.46], right: RIGHT, left: LEFT, throws: [0, 0.075, -0.07], lifts: 24 },
  finger: { grip: [0, -0.115, 0.46], right: FINGER, left: LEFT, throws: [0, 0.075, -0.07], lifts: 24 },
  long: { grip: [-0.075, -0.17, 0.2], right: NECK, left: under(0.29), throws: [-0.012, 0.03, -0.075], lifts: 11 },
};
const RAD = Math.PI / 180,
  v = (t: Triple) => new Vector3(...t),
  still = new Quaternion();
export const armed = (body: Body, holds: keyof typeof HOLDS = "short", kicked = false) => {
  const ways = HOLDS[holds],
    lift = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), kicked ? -ways.lifts * RAD : 0);
  const { of, rest, arm, start, grip } = rig(body),
    size = (arm("l")[0] + arm("l")[1]) / 0.56,
    eye = rest("head").clone().add(v(EYE).multiplyScalar(size)),
    held = eye.clone().add(
      v(ways.grip)
        .add(v(kicked ? ways.throws : [0, 0, 0]))
        .multiplyScalar(size),
    ),
    now = start();
  now.trunk(rest("pelvis").clone(), still, () => still);
  const place = body.names.map((_, k) => new Matrix4().makeTranslation(body.rest[k])),
    put = (k: number, at: Vector3, turn: Quaternion): void => {
      place[k].compose(at, turn, new Vector3(1, 1, 1));
    };
  for (const [s, sign, how] of [
    ["l", 1, ways.left],
    ["r", -1, ways.right],
  ] as const) {
    const f = v(how.fingers).normalize().applyQuaternion(lift),
      palm = v(how.palm).applyQuaternion(lift),
      p = palm.addScaledVector(f, -palm.dot(f)).normalize(),
      { hold, wrist } = grip(
        s,
        sign,
        held.clone().add(v(how.spot).applyQuaternion(lift).multiplyScalar(size)),
        f,
        sign > 0 ? p.clone().cross(f) : f.clone().cross(p),
      ),
      shoulder = now.at[of(`upperarm_${s}`)],
      way = wrist.clone().sub(shoulder),
      most = (arm(s)[0] + arm(s)[1]) * 0.99;
    now.hand(s, sign, hold, way.length() > most ? shoulder.clone().add(way.setLength(most)) : wrist, v(how.elbow));
    for (const bone of ["clavicle", "upperarm", "lowerarm", "hand"]) {
      const k = of(`${bone}_${s}`);
      put(k, now.at[k], now.turn[k]);
    }
    const hand = of(`hand_${s}`),
      across = rest(`index_01_${s}`)
        .clone()
        .sub(rest(`pinky_01_${s}`))
        .normalize(),
      inward = rest(`middle_01_${s}`)
        .clone()
        .sub(rest(`hand_${s}`))
        .cross(across)
        .multiplyScalar(sign)
        .normalize();
    for (const [finger, curl] of Object.entries({ ...how.curl, thumb: how.thumb })) {
      let up = hand,
        turn = now.turn[hand].clone(),
        at = now.at[hand].clone();
      for (const link of ["metacarpal", "01", "02", "03"]) {
        const k = of(`${finger}_${link}_${s}`);
        if (k < 0) continue;
        at = body.rest[k].clone().sub(body.rest[up]).applyQuaternion(turn).add(at);
        if (link !== "metacarpal") {
          const n = Number(link) - 1,
            next = of(`${finger}_0${n + 2}_${s}`),
            along = (
              next < 0 ? body.rest[k].clone().sub(body.rest[up]) : body.rest[next].clone().sub(body.rest[k])
            ).normalize();
          if (finger === "thumb" && !n && how.stands)
            turn = turn.clone().multiply(new Quaternion().setFromAxisAngle(inward, how.stands * RAD * sign));
          turn = turn
            .clone()
            .multiply(new Quaternion().setFromAxisAngle(along.clone().cross(inward).normalize(), curl[n] * RAD));
        }
        put(k, at, turn);
        up = k;
      }
    }
  }
  const moved = place.map((m, k) => m.clone().multiply(new Matrix4().makeTranslation(body.rest[k].clone().negate())));
  return {
    of,
    eye,
    held,
    lift,
    size,
    moved,
    bones: ["l", "r"].flatMap((s) => ["clavicle", "upperarm", "lowerarm", "hand"].map((b) => of(`${b}_${s}`))),
  };
};
