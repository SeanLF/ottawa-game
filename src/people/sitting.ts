import { Quaternion, Vector3 } from "three";
import frame from "./bikes.json" with { type: "json" };
import { type Body, type Pose, rig } from "./pose.ts";

export const PLACES = { sit: 3, phone: 2, left: 2, right: 2, stand: 2, drive: 1 } as const;
export type Place = keyof typeof PLACES;
export const SEAT = 0.45,
  POLE = new Vector3(-0.25, 1.42, 0.24);
const RAD = Math.PI / 180,
  SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  UP = new Vector3(0, 1, 0),
  LEFT = new Vector3(1, 0, 0),
  v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const facing = (yaw: number, nod: number): Quaternion =>
  new Quaternion().setFromAxisAngle(UP, yaw * RAD).multiply(new Quaternion().setFromAxisAngle(LEFT, nod * RAD));
interface Hold {
  spot: Vector3;
  fingers: Vector3;
  palm: Vector3;
}
const LOOK: Record<Place, [yaw: number, nod: number][]> = {
  sit: [
    [0, 4],
    [22, 8],
    [-18, 14],
  ],
  phone: [
    [-4, 34],
    [-8, 28],
  ],
  left: [
    [52, 4],
    [66, 9],
  ],
  right: [
    [-52, 4],
    [-66, 9],
  ],
  stand: [
    [8, 6],
    [-34, 10],
  ],
  drive: [[0, 5]],
};
/** How far the head is turned to the left, in radians. */
export const headed = (place: Place, k: number): number => LOOK[place][k][0] * RAD;
export const phoneIn = (k: number): Hold => ({
  spot: v(-0.06 - k * 0.03, 0.36 + k * 0.04, 0.3),
  fingers: v(0.5, 0.62, 0.55),
  palm: v(0.08, 0.66, -0.75),
});
export const chosen = (place: Place, seed: number, people: number): { who: number; pose: number; phase: number } => {
  const own = Math.abs(Math.floor(seed)),
    toss = (k: number) => {
      const n = Math.sin(own * 12.9898 + k * 78.233) * 43758.5453;
      return n - Math.floor(n);
    };
  return {
    who: (own * 7 + 3) % people,
    pose: Math.floor(toss(1) * PLACES[place]),
    phase: Math.floor(toss(2) * 16) / 16,
  };
};
/** `sinks` lowers the hands onto thinner thighs. */
export const sitter = (body: Body, seat = SEAT, sinks = 0) => {
  const { of, rest, arm, foot, start, grip } = rig(body),
    thigh = rest("pelvis").y - rest("thigh_l").y;
  const held = (s: string, sign: number, { spot, fingers, palm }: Hold) => {
    const f = fingers.clone().normalize(),
      p = palm.clone().addScaledVector(f, -palm.dot(f)).normalize();
    return grip(s, sign, spot, f, sign > 0 ? p.cross(f) : f.clone().cross(p));
  };
  const wheel = (sign: number): Hold => ({
    spot: v(sign * 0.215, 0.27, 0.42),
    fingers: v(-sign * 0.45, 0.35, 0.85),
    palm: v(-sign * 0.35, -0.55, 0.6),
  });
  const pose = (place: Place, k = 0): Pose => {
    const now = start(),
      up = place === "stand",
      drive = place === "drive",
      [yaw, nod] = LOOK[place][k],
      twist = up ? yaw * 0.15 : Math.max(-14, Math.min(14, yaw * 0.25)),
      back = up ? 2 : place === "phone" ? 2 : drive ? -4 : -9,
      away = drive ? 0.12 : place === "phone" ? 0.03 * k : 0.04 * k;
    const trunk = (lean: number) => {
      now.trunk(
        up ? v(0.02, rest("pelvis").y - 0.012, 0) : v(0, 0.048 + thigh, -0.05),
        facing(0, up ? 0 : -14),
        (share) => facing(twist * share, (up ? 0 : -14) * (1 - share) + lean * share),
      );
    };
    trunk(back);
    if (drive)
      for (
        let lean = back;
        lean < 22 &&
        now.at[of("upperarm_l")].distanceTo(held("l", 1, wheel(1)).wrist) > (arm("l")[0] + arm("l")[1]) * 0.94;
        lean += 1
      )
        trunk(lean);
    now.head(facing(yaw, nod));
    const lap = (sign: number): Hold => ({
        spot: v(sign * (0.1 + 0.015 * k), 0.185 - sinks, 0.25 + 0.03 * (sign > 0 ? k : 1)),
        fingers: v(-sign * 0.45, -0.22, 0.9),
        palm: v(0, -1, 0),
      }),
      hang: Hold = { spot: v(0, 0, 0), fingers: v(0, -1, 0.12), palm: v(-1, 0, 0) },
      low = (s: string, sign: number) =>
        now.at[of(`upperarm_${s}`)].clone().add(v(sign * 0.16, -1, 0.06).setLength((arm(s)[0] + arm(s)[1]) * 0.97));
    for (const [s, sign] of SIDES) {
      const own = drive
          ? wheel(sign)
          : up
            ? sign > 0
              ? hang
              : { spot: POLE.clone().add(v(-0.03, k * -0.12, 0)), fingers: v(0.35, 0, 0.94), palm: v(1, 0, -0.35) }
            : place === "phone" && sign < 0
              ? phoneIn(k)
              : lap(sign),
        { hold, wrist } = held(s, sign, own);
      now.hand(s, sign, hold, own === hang ? low(s, sign) : wrist, v(sign * 0.55, -0.8, -0.35));
      const { turn, sole } = foot(s, 0),
        floor = up
          ? v(sign * 0.115 + 0.01, frame.sole, sign * 0.05)
          : v(sign * (0.13 + (place === "sit" ? 0.02 * k : 0)), frame.sole - seat, 0.5 + away * (sign > 0 ? 1 : -0.6));
      now.step(s, floor.sub(sole), turn, v(sign * 0.12, 0.6, 1));
    }
    return now.pose;
  };
  return { pose, of };
};
