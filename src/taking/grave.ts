/** The War Memorial, where a soldier lies buried, and where a sentry was shot in October 2014. Nobody makes a joke here, and within `peace` metres no weapon is drawn, nobody is shot at from farther off, and no officer shoots. */
export const GRAVE = { x: 95, y: 374, far: 42, peace: 70 };
/** Is this place within `far` metres of it? */
export const byGrave = ({ x, y }: { x: number; y: number }, far = GRAVE.far): boolean => Math.hypot(x - GRAVE.x, y - GRAVE.y) < far;
export const atPeace = (at: { x: number; y: number }): boolean => byGrave(at, GRAVE.peace);
