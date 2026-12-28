import kerb from "./kerb.json" with { type: "json" };

export const liftRule = kerb;

const smooth = (t: number): number => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

export const liftAt = (road: number, walk: number, crossing: number): number => {
  if (!(road <= 0)) return 0;
  const edge = smooth((walk + kerb.fall) / kerb.fall),
    meet = smooth(crossing / kerb.ramp);
  return kerb.high * Math.min(edge, meet);
};

export interface Plate {
  x0: number;
  y0: number;
  step: number;
  n: number;
  lift: Float32Array;
  road: Float32Array;
}

type Field = (x: number, y: number) => number;

export const plateOf = (
  x0: number,
  y0: number,
  span: number,
  { road, walk, crossing }: { road: Field; walk: Field; crossing: Field },
): Plate => {
  const { step, fall, margin } = kerb,
    n = Math.round(span / step) + 1,
    lift = new Float32Array(n * n),
    roads = new Float32Array(n * n);
  for (let gy = 0; gy < n; gy += 1)
    for (let gx = 0; gx < n; gx += 1) {
      const x = x0 + gx * step,
        y = y0 + gy * step,
        o = gy * n + gx,
        r = road(x, y),
        w = walk(x, y);
      roads[o] = r;
      if (r <= margin && w > -fall) lift[o] = liftAt(Math.min(r, 0), w, crossing(x, y));
    }
  return { x0, y0, step, n, lift, road: roads };
};

export const plateAt = (plate: Plate, grid: Float32Array, x: number, y: number): number => {
  const u = (x - plate.x0) / plate.step,
    v = (y - plate.y0) / plate.step;
  if (!(u >= 0 && v >= 0 && u <= plate.n - 1 && v <= plate.n - 1)) return 0;
  const a = Math.min(plate.n - 2, Math.floor(u)),
    b = Math.min(plate.n - 2, Math.floor(v)),
    s = u - a,
    t = v - b,
    o = b * plate.n + a;
  return (
    (grid[o] * (1 - s) + grid[o + 1] * s) * (1 - t) + (grid[o + plate.n] * (1 - s) + grid[o + plate.n + 1] * s) * t
  );
};

export const standing = (plate: Plate, x: number, y: number): number =>
  plateAt(plate, plate.road, x, y) > 0 ? 0 : plateAt(plate, plate.lift, x, y);
