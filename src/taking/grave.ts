export const GRAVE = { x: 95, y: 374, far: 42 };
export const byGrave = ({ x, y }: { x: number; y: number }, far = GRAVE.far): boolean =>
  Math.hypot(x - GRAVE.x, y - GRAVE.y) < far;
