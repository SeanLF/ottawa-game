export interface Spot {
  x: number;
  y: number;
}
export const isOfficer = (habit: string | undefined): boolean => habit === "officer";
export const ready = (last: number, t: number, every: number): boolean => t - last >= every;
export const targetOf = <T extends Spot>(
  at: Spot,
  all: Iterable<T>,
  child: (b: T) => boolean,
  reach: number,
): T | null => {
  let best: T | null = null,
    least = reach;
  for (const b of all) {
    if (child(b)) continue;
    const far = Math.hypot(b.x - at.x, b.y - at.y);
    if (far <= least) {
      least = far;
      best = b;
    }
  }
  return best;
};
