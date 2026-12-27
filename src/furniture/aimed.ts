import type * as THREE from "three";

export type Triple = readonly [number, number, number];
/** Where a straight line meets a drawn part: how far along, which way that face looks, and the look of it, which is the number in src/furniture/look.ts. */
export interface Met {
  far: number;
  normal: Triple;
  look: number;
}
/** What the looks are made of, for the sound and the chips. All others are metal. */
export const GLASS = 5;
const LAMP = 6;
const WOOD: ReadonlySet<number> = new Set([1, 2, 12]),
  SNOW = 13;
export const stuffOf = (look: number): "glass" | "wood" | "metal" =>
  look === GLASS || look === LAMP ? "glass" : WOOD.has(look) ? "wood" : "metal";
/** `place` puts the part into the scene: a matrix without a skew, its columns one after the other. Places and ways are those of the scene, y up. */
export const meetsPart = (
  g: Pick<THREE.BufferGeometry, "index" | "getAttribute">,
  place: ArrayLike<number>,
  from: Triple,
  way: Triple,
  reach: number,
): Met | null => {
  const at = g.getAttribute("position").array,
    dye = g.getAttribute("dye"),
    index = g.index?.array;
  if (!index) return null;
  const col = (k: number): Triple => [place[k * 4], place[k * 4 + 1], place[k * 4 + 2]],
    [X, Y, Z] = [col(0), col(1), col(2)],
    size = X[0] ** 2 + X[1] ** 2 + X[2] ** 2,
    high = Y[0] ** 2 + Y[1] ** 2 + Y[2] ** 2,
    deep = Z[0] ** 2 + Z[1] ** 2 + Z[2] ** 2,
    d: Triple = [from[0] - place[12], from[1] - place[13], from[2] - place[14]];
  const own = (v: Triple): Triple => [
      (v[0] * X[0] + v[1] * X[1] + v[2] * X[2]) / size,
      (v[0] * Y[0] + v[1] * Y[1] + v[2] * Y[2]) / high,
      (v[0] * Z[0] + v[1] * Z[1] + v[2] * Z[2]) / deep,
    ],
    o = own(d),
    w = own(way);
  let best = reach,
    hit = -1,
    n: Triple = [0, 1, 0];
  for (let k = 0; k < index.length; k += 3) {
    const a = index[k] * 3,
      b = index[k + 1] * 3,
      c = index[k + 2] * 3,
      ux = at[b] - at[a],
      uy = at[b + 1] - at[a + 1],
      uz = at[b + 2] - at[a + 2],
      vx = at[c] - at[a],
      vy = at[c + 1] - at[a + 1],
      vz = at[c + 2] - at[a + 2];
    const px = w[1] * vz - w[2] * vy,
      py = w[2] * vx - w[0] * vz,
      pz = w[0] * vy - w[1] * vx,
      det = ux * px + uy * py + uz * pz;
    if (Math.abs(det) < 1e-12) continue;
    const sx = o[0] - at[a],
      sy = o[1] - at[a + 1],
      sz = o[2] - at[a + 2],
      u = (sx * px + sy * py + sz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = sy * uz - sz * uy,
      qy = sz * ux - sx * uz,
      qz = sx * uy - sy * ux,
      v = (w[0] * qx + w[1] * qy + w[2] * qz) / det,
      t = (vx * qx + vy * qy + vz * qz) / det;
    if (v < 0 || u + v > 1 || t <= 0 || t >= best) continue;
    const look = lookOf(dye, index[k]);
    if (look === SNOW) continue;
    best = t;
    hit = look;
    n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  }
  if (hit < 0) return null;
  const out = [0, 1, 2].map((k) => (n[0] * X[k]) / size + (n[1] * Y[k]) / high + (n[2] * Z[k]) / deep),
    long = Math.hypot(...out) * (out[0] * way[0] + out[1] * way[1] + out[2] * way[2] > 0 ? -1 : 1) || 1;
  return { far: best, normal: [out[0] / long, out[1] / long, out[2] / long], look: hit };
};
const lookOf = (dye: { getW: (k: number) => number }, k: number): number => Math.floor((dye.getW(k) * 255) / 16 + 0.02);
