const G = 9.81,
  SHARE = 0.3,
  MOST = 0.22;
export interface Way {
  x: number;
  y: number;
}
/** How far he leans over his feet, in radians, and to which side: against whatever would tip him over, so ahead when he speeds up, back when he brakes and into a bend. Only a share of what a stiff pole would need, since a body also bends. */
export const leant = (was: Way, now: Way, dt: number): Way => {
  if (dt <= 0) return { x: 0, y: 0 };
  const x = (now.x - was.x) / dt,
    y = (now.y - was.y) / dt,
    much = Math.hypot(x, y);
  if (much < 1e-6) return { x: 0, y: 0 };
  const lean = Math.min(MOST, Math.atan((SHARE * much) / G)) / much;
  return { x: x * lean, y: y * lean };
};
