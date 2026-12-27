import type { Section } from "./coach";

export const FLOOR = 0.4,
  TOP = 0.85,
  PITCH = 0.82,
  DEEP = 0.42,
  BACK = 1.42,
  SEATS = [0.47, 0.93],
  WIDE = 0.44,
  AISLE = 0.25,
  WALL = 1.15,
  CLEAR = 0.7,
  POLES = 0.3,
  CAB = { x: 0.65, y: 1, z: 1.72, wall: 1.28, wheel: [0.65, 1.24, 2.17], back: 1.55 };
export type Pose = "sit" | "phone" | "left" | "right" | "stand" | "drive";
export interface Spot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  key: [number, number];
}
const fract = (v: number): number => v - Math.floor(v);
export const toss = (x: number, y: number): number => {
  const q = [fract(x * 0.1031), fract(y * 0.1031), fract(x * 0.1031)],
    more = q[0] * (q[1] + 33.33) + q[1] * (q[2] + 33.33) + q[2] * (q[0] + 33.33);
  return fract((q[0] + q[1] + 2 * more) * (q[2] + more));
};
export const seatsOf = ({ room, doors }: Pick<Section, "room" | "doors">, nose: boolean): Spot[] => {
  const out: Spot[] = [],
    [ahead, behind] = room;
  for (let row = Math.floor(behind / PITCH); row * PITCH < ahead; row += 1) {
    const z = row * PITCH + DEEP / 2;
    if (
      z - DEEP / 2 < behind + 0.15 ||
      z > ahead - (nose ? CAB.back : 0.35) ||
      doors.some((d) => Math.abs(z - d) < CLEAR)
    )
      continue;
    for (const col of [-2, -1, 1, 2])
      out.push({ x: Math.sign(col) * SEATS[Math.abs(col) - 1], y: TOP, z, yaw: 0, key: [row, col] });
  }
  return out;
};
export const polesOf = ({ doors }: Pick<Section, "doors">): [x: number, z: number][] =>
  doors.flatMap(
    (d) =>
      [
        [-POLES, d - CLEAR],
        [POLES, d - CLEAR],
      ] as [number, number][],
  );
export const standsOf = (section: Pick<Section, "doors">, [hx, hz]: [number, number]): Spot[] =>
  polesOf(section).flatMap(([x, z], k) =>
    (x < 0 ? [0, Math.PI] : [-Math.PI / 2]).map((yaw, q) => ({
      x: x - hx * Math.cos(yaw) - hz * Math.sin(yaw),
      y: FLOOR,
      z: z + hx * Math.sin(yaw) - hz * Math.cos(yaw),
      yaw,
      key: [90 + k, q] as [number, number],
    })),
  );
export const taken = ({ key: [a, b] }: Spot, seed: number): number => toss(a + 31 + seed * 13, b + 7 + seed * 13);
export const poseOf = ({ x, key: [a, b] }: Spot, seed: number): Pose => {
  const what = toss(a + 57 + seed * 29, b + 3 + seed * 17);
  return a >= 90
    ? "stand"
    : what < 0.27
      ? "phone"
      : what < 0.62 && Math.abs(x) > 0.7
        ? x > 0
          ? "left"
          : "right"
        : "sit";
};
/** The place for somebody who rides along: a free one at a window, nearest to the door he comes in by. In a full bus none is free. */
export const windowSeat = (seats: readonly Spot[], seed: number, load: number, door: number): number => {
  let best = -1,
    least = Infinity;
  seats.forEach((s, k) => {
    const far = Math.abs(s.z - door);
    if (Math.abs(s.x) > 0.7 && far < least && taken(s, seed) >= load) {
      best = k;
      least = far;
    }
  });
  return best;
};
