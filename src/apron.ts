/** One metre of a bridge end: two points on the deck's edge with their distance to its sidewalk's edge, each with its foot in the street. */
export type Apron = [
  ax: number,
  ay: number,
  az: number,
  arim: number,
  fx: number,
  fy: number,
  fz: number,
  bx: number,
  by: number,
  bz: number,
  brim: number,
  gx: number,
  gy: number,
  gz: number,
];
export const ramps = (aprons: Apron[]): { at: number[]; index: number[] } => {
  const at: number[] = [],
    index: number[] = [];
  for (const [ax, ay, az, arim, fx, fy, fz, bx, by, bz, brim, gx, gy, gz] of aprons) {
    const o = at.length / 4,
      left = (fx - ax) * (gy - ay) - (fy - ay) * (gx - ax) > 0;
    at.push(ax, ay, az, arim, fx, fy, fz, arim, gx, gy, gz, brim, bx, by, bz, brim);
    index.push(...(left ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2]));
  }
  return { at, index };
};
