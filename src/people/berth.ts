/** How much room somebody walking leaves round another person: a wide one round whoever lies there, unless he is a zombie looking for exactly that. */
export const berth = ({ walks, lies }: { walks: boolean; lies: boolean }, ill: boolean): number =>
  lies && !ill ? 1.7 : walks ? 0.65 : 0.9;
export const WIDEST = 1.7;
export interface Round {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
}
/** A long thing on wheels as a row of circles from its rear to its front, the horse before it included, so near one another that nobody fits between them. */
export const alongOf = (
  {
    x,
    y,
    dx,
    dy,
    v,
    front,
    rear,
    wide,
  }: { x: number; y: number; dx: number; dy: number; v: number; front: number; rear: number; wide: number },
  into: Round[],
): Round[] => {
  const r = wide / 2,
    long = Math.max(0, front - rear - wide),
    many = Math.max(1, Math.ceil(long / Math.max(0.6, r)));
  for (let k = 0; k <= many; k += 1) {
    const d = rear + r + (long * k) / many;
    into.push({ x: x + dx * d, y: y + dy * d, r, vx: dx * v, vy: dy * v });
  }
  return into;
};
