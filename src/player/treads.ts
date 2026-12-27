/** Walking on roofs. `lift` is how high his feet are over the ground, and so is every height here. */
type High = (x: number, y: number) => number;

/** His soles are this little over the roof, so that they never cut into it. */
export const SOLE = 0.02;
/** So high a step he takes in his stride, so high a one he still catches as he comes down on an edge, and so deep a one he takes without falling. */
export const STEP = { up: 0.9, holds: 0.5, down: 0.5 };
/** What stands no higher than this over his feet carries him wherever he comes from. */
export const NEAR = 0.3;
/** Metres to each side in which a foot still finds the roof: an edge, or a gap between two houses that is narrower than a step. */
const WIDE = 0.25,
  SIDES = [0, 1, 2, 3, 4, 5, 6, 7].map(
    (k) => [Math.cos((k * Math.PI) / 4) * WIDE, Math.sin((k * Math.PI) / 4) * WIDE] as const,
  );
/** How fast his feet come up a step at least, in m/s, how many times as fast as he walks on a slope, how far ahead he looks at it, and how much higher it may be there. */
const RISES = 3,
  STEEP = 1.8,
  AHEAD = 0.5;

/** The roof that his feet find: under him, or where that is too deep, beside him. */
export const underfoot = (roof: High, x: number, y: number, lift: number, up: number): number => {
  const here = roof(x, y),
    meets = (r: number): boolean => r > 0 && r + SOLE >= lift - STEP.down && r + SOLE <= lift + up;
  if (here + SOLE >= lift - STEP.down) return here;
  const best = Math.max(...SIDES.map(([a, b]) => roof(x + a, y + b)).filter(meets));
  return best > 0 ? best : here;
};
/** What carries him: the roof with his feet on it or a step of `up` higher, else the street. */
export const carries = (roof: number, lift: number, up: number): number =>
  roof > 0 && lift >= roof + SOLE - Math.max(NEAR, up) ? roof + SOLE : 0;
/** His feet a moment later when the roof under them is at `floor`: up and down a slope they stay on it. Null when it is so far down that he falls. */
export const treads = (lift: number, floor: number, speed: number, dt: number): number | null => {
  const most = Math.max(RISES, speed * STEEP) * dt;
  if (floor >= lift) return Math.min(floor, lift + most);
  return lift - floor <= STEP.down ? Math.max(floor, lift - most) : null;
};
/** Whether it goes up too steeply for his feet, seen from the way he goes. */
export const steep = (roof: High, x: number, y: number, vx: number, vy: number, lift: number): boolean => {
  const v = Math.hypot(vx, vy);
  return v > 1e-6 && roof(x + (vx / v) * AHEAD, y + (vy / v) * AHEAD) > lift + STEP.up;
};
