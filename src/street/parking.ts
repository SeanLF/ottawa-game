interface Drawn {
  list: readonly { id: string }[];
}
/** Drawing places in every garage that are kept free for what he leaves in the street. */
export const HELD = 8;
/** The garage that can draw a model: ploughs and carriages have one of their own. */
export const housed = <Y extends Drawn>(
  yards: readonly (Y | null | undefined)[],
  model: string,
): { yard: Y; kind: number } | null => {
  for (const yard of yards) {
    const kind = yard?.list.findIndex((v) => v.id === model) ?? -1;
    if (yard && kind >= 0) return { yard, kind };
  }
  return null;
};
type Three = [x: number, y: number, z: number];
const STEEP = 0.35,
  unit = ([x, y, z]: Three): Three => {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  },
  cross = (a: Three, b: Three): Three => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
/** How something stands on the ground with its wheels: its own three axes in the scene and the height of its middle. A step, such as the edge of a wall, is no slope. */
export const stood = (
  ground: (x: number, y: number) => number | null,
  { x, y, z, face }: { x: number; y: number; z: number; face: number },
  { front, rear, wide }: { front: number; rear: number; wide: number },
): { left: Three; up: Three; ahead: Three; z: number } => {
  const c = Math.cos(face),
    s = Math.sin(face),
    at = (along: number, aside: number): number => ground(x + c * along - s * aside, y + s * along + c * aside) ?? z,
    a = front * 0.62,
    b = rear * 0.62,
    w = wide * 0.4,
    za = at(a, 0),
    zb = at(b, 0),
    zl = at(0, w),
    zr = at(0, -w),
    climb = (za - zb) / (a - b || 1),
    roll = (zl - zr) / (2 * w || 1);
  const flat = Math.abs(climb) > STEEP,
    level = flat ? 0 : climb,
    ahead = unit([c, level, -s]),
    side = unit([-s, Math.abs(roll) > STEEP ? 0 : roll, -c]),
    up = unit(cross(ahead, side));
  return { left: cross(up, ahead), up, ahead, z: flat ? z : zb - level * b };
};
