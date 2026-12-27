/** The War Memorial, where a soldier lies buried. Nobody makes a joke here. */
export const GRAVE = { x: 95, y: 374, far: 42 };
/** Is this place within `far` metres of it? */
export const byGrave = ({ x, y }: { x: number; y: number }, far = GRAVE.far): boolean =>
  Math.hypot(x - GRAVE.x, y - GRAVE.y) < far;
