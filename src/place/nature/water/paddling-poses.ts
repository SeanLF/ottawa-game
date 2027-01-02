import { Quaternion, Vector3 } from "three";
import { type Body, rig } from "../../../life/people/pose.ts";
import { type Act, boats, heldAt, holds, type Paddled, type Side } from "./paddle-rules.ts";

const RAD = Math.PI / 180,
  SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z),
  about = (axis: Vector3, deg: number): Quaternion => new Quaternion().setFromAxisAngle(axis, deg * RAD),
  X = v(1, 0, 0),
  Y = v(0, 1, 0);
const TALL = 0.533,
  SEAT = v(0, 0.098, 0);
export const sizeOf = (body: Body): number => +Math.min(1, rig(body).gap("pelvis", "upperarm_l").y / TALL).toFixed(3);
type Now = ReturnType<ReturnType<typeof rig>["start"]>;
export const paddler = (body: Body) => {
  const { start, grip, arm, of } = rig(body),
    own = sizeOf(body);
  const legs: Record<string, (now: Now, s: string, sign: number, floor: number) => void> = {
    kneels: (now, s, sign, floor) => {
      now.step(s, v(sign * 0.15, floor + 0.07, -0.08), about(X, 165), v(sign * 0.12, -0.42, 1));
    },
    rows: (now, s, sign, floor) => {
      now.step(s, v(sign * 0.15, floor + 0.11, 0.68), about(X, -24), v(sign * 0.16, 1, 0.1));
    },
    legs: (now, s, sign, floor) => {
      now.step(s, v(sign * 0.1, floor + 0.1, 0.77), about(X, -8), v(sign * 0.12, 1, 0.1));
    },
  };
  return (kind: Paddled, act: Act, side: Side, u: number) => {
    const { sits, seat, floor } = boats[kind],
      { lift, lean, twist, ...one } = heldAt(kind, act, side, u, holds()),
      pair = boats[kind].tool === "oars",
      size = pair ? 1 : own,
      flipped: Side = side > 0 ? -1 : 1,
      other = pair ? heldAt(kind, act, flipped, u, holds()) : one,
      now = start();
    now.trunk(SEAT.clone(), about(Y, twist * 0.25).multiply(about(X, lean * 0.4)), (share) =>
      about(Y, twist * (0.25 + 0.75 * share)).multiply(about(X, lean * (0.4 + 0.6 * share))),
    );
    now.head(about(X, 6));
    let off = 0;
    const two = boats[kind].tool === "double",
      passing = lift * size;
    for (const [s, sign] of SIDES) {
      const { at, way, left, right } = sign === side ? one : other,
        shaft = v(...way),
        from = v(...at).multiplyScalar(size),
        along = sign > 0 ? left : right,
        spot = from.clone().addScaledVector(shaft, along * size),
        shoulder = now.at[of(`upperarm_${s}`)];
      const low = two || pair ? 1 : Math.min(1, Math.max(0, along / 0.35)),
        reach = spot.clone().sub(shoulder),
        over = reach.clone().addScaledVector(shaft, -reach.dot(shaft)).normalize(),
        across = v(-sign, 0, 0)
          .addScaledVector(shaft, shaft.x * sign)
          .normalize(),
        up = two ? shaft.clone().multiplyScalar(-sign) : shaft.clone().negate();
      if (!two && -side === sign && passing > 0) spot.addScaledVector(Y, passing);
      const a = grip(s, sign, spot, over, up),
        b = grip(s, sign, spot, over.clone().addScaledVector(shaft, 0.35).normalize(), across),
        hold = b.hold.clone().slerp(a.hold, low * low * (3 - 2 * low)),
        palm = a.wrist.clone().sub(spot).applyQuaternion(a.hold.clone().invert()).applyQuaternion(hold),
        wrist = spot.clone().add(palm),
        gap = wrist.clone().sub(shoulder),
        most = (arm(s)[0] + arm(s)[1]) * 0.992;
      const far = Math.max(0, gap.length() - most);
      off = Math.max(off, far);
      now.hand(s, sign, hold, far ? shoulder.clone().add(gap.setLength(most)) : wrist, v(sign * 0.75, -0.6, -0.35));
      legs[sits](now, s, sign, floor - seat[1]);
    }
    return { pose: now.pose, off, bend: now.pose.bend };
  };
};
