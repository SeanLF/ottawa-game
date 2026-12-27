export type Point = [x: number, y: number];
export interface Beach {
  name: string;
  x: number;
  y: number;
  sand: Point[];
  shore: Point[][];
  chairs: [x: number, y: number, turn: number, guess: number][];
}
export interface Sands {
  beaches: Beach[];
  nets: [x: number, y: number, turn: number, guess: number][];
}

/** The map of the water's edge around one beach: how far it is to the water and to the sand, up to 16 m to either side. The ground is painted with it. */
export const WIDE = 512,
  REACH = 16;
const nearest = (
  ax: number,
  ay: number,
  bx: number,
  by: number,
  x: number,
  y: number,
): { far: number; left: number; u: number } => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return { far: Math.hypot(x - ax - dx * u, y - ay - dy * u), left: dx * (y - ay) - dy * (x - ax), u };
};
export const inside = (ring: readonly Point[], x: number, y: number): boolean => {
  let within = false;
  for (let k = 0, q = ring.length - 1; k < ring.length; q = k, k += 1) {
    const [ax, ay] = ring[k],
      [bx, by] = ring[q];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) within = !within;
  }
  return within;
};
/** Metres to the edge of the water, positive in the water. The water lies on the left of every line. */
export const toWater = (shore: readonly Point[][], x: number, y: number): number => {
  let far = Infinity,
    sign = -1;
  for (const line of shore)
    for (let k = 1; k < line.length; k += 1) {
      const one = nearest(...line[k - 1], ...line[k], x, y);
      if (one.far < far - 1e-6 || (one.far < far + 1e-6 && one.u > 0 && one.u < 1)) {
        far = one.far;
        sign = one.left > 0 ? 1 : -1;
      }
    }
  return far * sign;
};
const byte = (metres: number): number => Math.round(Math.min(1, Math.max(0, metres / (2 * REACH) + 0.5)) * 255);
/** One texel a metre, two channels: the way to the water and the way to the sand, both positive inside. */
export const edges = (beaches: readonly Beach[], x0: number, y0: number, size = WIDE): Uint8Array => {
  const water = new Float32Array(size * size).fill(-REACH),
    sand = new Float32Array(size * size).fill(-REACH),
    best = new Float32Array(size * size).fill(REACH),
    rim = new Float32Array(size * size).fill(REACH);
  const around = (
    ax: number,
    ay: number,
    bx: number,
    by: number,
    each: (k: number, one: ReturnType<typeof nearest>) => void,
  ): void => {
    for (
      let j = Math.max(0, Math.floor(Math.min(ay, by) - y0 - REACH));
      j <= Math.min(size - 1, Math.max(ay, by) - y0 + REACH);
      j += 1
    )
      for (
        let i = Math.max(0, Math.floor(Math.min(ax, bx) - x0 - REACH));
        i <= Math.min(size - 1, Math.max(ax, bx) - x0 + REACH);
        i += 1
      )
        each(j * size + i, nearest(ax, ay, bx, by, x0 + i + 0.5, y0 + j + 0.5));
  };
  for (const b of beaches) {
    for (const line of b.shore)
      for (let k = 1; k < line.length; k += 1)
        around(...line[k - 1], ...line[k], (at, { far, left, u }) => {
          if (far < best[at] - 1e-4 || (far < best[at] + 1e-4 && u > 0 && u < 1)) {
            best[at] = far;
            water[at] = left > 0 ? far : -far;
          }
        });
    b.sand.forEach((p, k) => {
      around(...p, ...b.sand[(k + 1) % b.sand.length], (at, { far }) => {
        rim[at] = Math.min(rim[at], far);
      });
    });
    const xs = b.sand.map((p) => p[0]),
      ys = b.sand.map((p) => p[1]);
    for (
      let j = Math.max(0, Math.floor(Math.min(...ys) - y0) - REACH);
      j < Math.min(size, Math.max(...ys) - y0 + REACH);
      j += 1
    )
      for (
        let i = Math.max(0, Math.floor(Math.min(...xs) - x0) - REACH);
        i < Math.min(size, Math.max(...xs) - x0 + REACH);
        i += 1
      ) {
        const at = j * size + i;
        sand[at] = Math.max(sand[at], inside(b.sand, x0 + i + 0.5, y0 + j + 0.5) ? rim[at] : -rim[at]);
      }
  }
  const out = new Uint8Array(size * size * 2);
  for (let k = 0; k < size * size; k += 1) {
    out[k * 2] = byte(water[k]);
    out[k * 2 + 1] = byte(sand[k]);
  }
  return out;
};
