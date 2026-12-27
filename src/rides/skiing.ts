export type Act = "stand" | "stride" | "climb" | "glide" | "down" | "plough";
const STEEP = 0.075,
  FALLS = -0.045,
  QUICK = 5,
  STANDS = 0.25;
/** What a skier does: herringbone where it climbs, a tuck where it runs by itself, the plough to brake, the long stride between. */
export const act = ({
  speed,
  going,
  stop,
  slope,
}: {
  speed: number;
  going: boolean;
  stop: number;
  slope: number;
}): Act => {
  if (stop > 0.5) return "plough";
  if (going && slope > STEEP) return "climb";
  if (speed > QUICK && (slope < FALLS || !going)) return "down";
  if (going) return "stride";
  return speed < STANDS ? "stand" : "glide";
};
export type Gear = readonly [
  side: number,
  ahead: number,
  up: number,
  out: number,
  nose: number,
  gripSide: number,
  gripAhead: number,
  gripUp: number,
  tipSide: number,
  tipAhead: number,
  tipUp: number,
];
/** Ski and pole between two frames of an act that goes round. */
export const between = (
  rows: readonly (readonly [Gear, Gear])[],
  [first, count]: readonly [number, number, ...unknown[]],
  at: number,
  hand: 0 | 1,
  into: number[],
  share: number,
): void => {
  const low = Math.floor(at),
    k = at - low,
    a = rows[first + (((low % count) + count) % count)][hand],
    b = rows[first + ((((low + 1) % count) + count) % count)][hand];
  for (let q = 0; q < a.length; q += 1) into[q] += (a[q] * (1 - k) + b[q] * k) * share;
};
