const OUT = 110,
  FRONT = 0.2,
  LEAST = 20;
export interface Viewer {
  x: number;
  y: number;
  look: number;
}
export const unseen = (p: { x: number; y: number }, far: number, me: Viewer): boolean =>
  far > OUT || (p.x - me.x) * Math.cos(me.look) + (p.y - me.y) * Math.sin(me.look) < FRONT * far;
export const standingShare = <T extends { x: number; y: number }>(
  people: readonly T[],
  guest: (p: T) => boolean,
  me: { x: number; y: number },
  far: number,
): number =>
  people.reduce((n, p) => n + (guest(p) && Math.hypot(p.x - me.x, p.y - me.y) < far ? 1 : 0), 0) /
  Math.max(LEAST, people.length);
