export interface Spot {
  x: number;
  y: number;
}
export interface Place extends Spot {
  face: number;
}
const LONG = 2.6,
  WIDE = 1.2,
  NEAR = 5,
  FAR = 16,
  SIDE = 9,
  STEP = 1,
  APART = 6;
/** Where cars stand by a door: along the street, as near as they have room, and never on one another. */
export const porch = (
  door: Spot,
  out: readonly [number, number],
  many: number,
  free: (x: number, y: number) => boolean,
): Place[] => {
  const [ox, oy] = out,
    face = Math.atan2(ox, -oy),
    found: Place[] = [],
    c = Math.cos(face),
    s = Math.sin(face);
  const spots: Place[] = [];
  for (let far = NEAR; far <= FAR; far += STEP)
    for (let side = -SIDE; side <= SIDE; side += STEP * 1.5)
      spots.push({ x: door.x + ox * far + c * side, y: door.y + oy * far + s * side, face });
  spots.sort((a, b) => Math.hypot(a.x - door.x, a.y - door.y) - Math.hypot(b.x - door.x, b.y - door.y));
  for (const p of spots) {
    if (found.length >= many) break;
    if (
      Math.abs((p.x - door.x) * c + (p.y - door.y) * s) < WIDE * 2 ||
      found.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < APART)
    )
      continue;
    let fits = true;
    for (const a of [-1, -0.5, 0, 0.5, 1])
      for (const b of [-1, 0, 1]) fits &&= free(p.x + c * LONG * a - s * WIDE * b, p.y + s * LONG * a + c * WIDE * b);
    if (fits) found.push(p);
  }
  return found;
};
