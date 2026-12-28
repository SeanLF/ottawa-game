import rules from "./cart.json" with { type: "json" };

export interface Pose {
  x: number;
  y: number;
  face: number;
}
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const behind = ({ x, y, face }: Pose, far: number): Pose => ({
  x: x - Math.cos(face) * far,
  y: y - Math.sin(face) * far,
  face,
});
export const towed = (tug: Pose, carts: readonly Pose[]): Pose[] => {
  let point = behind(tug, rules.hitch);
  return carts.map((cart) => {
    const dx = point.x - cart.x,
      dy = point.y - cart.y,
      drawn = Math.hypot(dx, dy) > 1e-6 ? Math.atan2(dy, dx) : cart.face,
      fold = wrap(drawn - point.face),
      face = Math.abs(fold) > rules.fold ? point.face + Math.sign(fold) * rules.fold : drawn,
      next = behind({ ...point, face }, rules.tow);
    point = behind(next, rules.rear);
    return next;
  });
};
export const coupled = (tug: Pose, trains: readonly (readonly Pose[])[]): number => {
  const hitch = behind(tug, rules.hitch),
    far = trains.map(([first]) => Math.hypot(first.x - hitch.x, first.y - hitch.y)),
    least = Math.min(...far);
  return least < rules.near ? far.indexOf(least) : -1;
};
