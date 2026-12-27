import type * as Rapier from "@dimforge/rapier3d-compat";
import numbers from "./numbers.json" with { type: "json" };

export type Dips = Float32Array;
export type Level = (x: number, z: number) => number | null;
const own = numbers.water,
  G = numbers.world.gravity,
  EACH = 5,
  GAUSS = 1 / Math.sqrt(3);
interface Block {
  at: readonly [number, number, number];
  half: readonly [number, number, number];
  turn: readonly [number, number, number, number];
  kilos: number;
}
const turned = (
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
  w: number,
): [number, number, number] => {
  const e = 2 * (b * z - c * y),
    f = 2 * (c * x - a * z),
    g = 2 * (a * y - b * x);
  return [x + w * e + b * g - c * f, y + w * f + c * e - a * g, z + w * g + a * f - b * e];
};
export const dipsOf = (blocks: readonly Block[], dense: number): Dips =>
  Float32Array.from(
    blocks.flatMap(({ at, half, turn, kilos }) =>
      [-GAUSS, GAUSS].flatMap((i) =>
        [-GAUSS, GAUSS].flatMap((j) =>
          [-GAUSS, GAUSS].flatMap((k) => {
            const [x, y, z] = turned(i * half[0], j * half[1], k * half[2], ...turn);
            return [at[0] + x, at[1] + y, at[2] + z, (half[0] + half[1] + half[2]) / 3, kilos / 8 / dense];
          }),
        ),
      ),
    ),
  );
const under = (deep: number, tall: number): number => Math.max(0, Math.min(1, deep / tall + 0.5));
export const buoys = (
  body: Rapier.RigidBody,
  dips: Dips,
  level: Level,
  dt: number,
  full: (x: number) => number = () => 0,
): number => {
  const p = body.translation(),
    q = body.rotation(),
    v = body.linvel(),
    w = body.angvel(),
    com = body.worldCom(),
    mass = body.mass(),
    many = dips.length / EACH;
  let wet = 0;
  for (let k = 0; k < dips.length; k += EACH) {
    const [rx, ry, rz] = turned(dips[k], dips[k + 1], dips[k + 2], q.x, q.y, q.z, q.w),
      at = { x: p.x + rx, y: p.y + ry, z: p.z + rz },
      top = level(at.x, at.z);
    if (top === null) continue;
    const share = under(top - at.y, dips[k + 3]);
    if (!share) continue;
    wet += share / many;
    const x = at.x - com.x,
      y = at.y - com.y,
      z = at.z - com.z,
      vx = v.x + w.y * z - w.z * y - own.drifts[0],
      vy = v.y + w.z * x - w.x * z,
      vz = v.z + w.x * y - w.y * x - own.drifts[1],
      part = mass / many,
      thin = Math.min(1, part / dips[k + 4]),
      holds =
        -part *
        (1 - Math.exp((-(own.holds + own.fast * Math.hypot(vx, vy, vz)) * share * dt) / Math.max(own.lightest, thin)));
    body.applyImpulseAtPoint(
      { x: vx * holds, y: vy * holds + dips[k + 4] * (1 - full(dips[k])) * share * G * dt, z: vz * holds },
      at,
      true,
    );
  }
  return wet;
};
