/** `places` are matrices of sixteen numbers, `tones` colour and power, of the light that a lamp throws on the ground. */
export interface Lamplight {
  city: number;
  places: ArrayLike<number>;
  tones: ArrayLike<number>;
}
export interface Lit {
  x: number;
  y: number /** Where it hangs. */;
  z: number /** How far above the ground. */;
  high: number;
  tone: readonly [number, number, number];
  much: number;
}
export interface Sheet {
  x0: number;
  y0: number;
  wide: number;
  texel: number;
  low: number;
  span: number;
}
/** What the brightest texel stands for; src/neon/shader.ts reads it back with the same number. */
export const FULLEST = 3;
const HANGS = 0.62,
  SHOP = { high: 2.6, out: 1.4, tone: [1, 0.8, 0.55], much: 0.5 } as const,
  FAR = 4.4;
type Named = readonly [ax: number, ay: number, bx: number, by: number, base: number, ...unknown[]];
/** The lamps that stand in this city, 1 for Today and 2 for Solarpunk, and a light before every shop that is given. A lamp without power is broken. */
export const lampsIn = (all: readonly Lamplight[], city: number, shops: readonly Named[]): Lit[] => [
  ...all
    .filter((g) => g.city === 0 || g.city === city)
    .flatMap(({ places: p, tones: t }) =>
      Array.from({ length: Math.floor(p.length / 16) }, (_, k): Lit => {
        const o = k * 16,
          high = (Math.hypot(p[o], p[o + 2]) / 2) * HANGS;
        return {
          x: p[o + 12],
          y: -p[o + 14],
          z: p[o + 13] + high,
          high,
          tone: [t[k * 4], t[k * 4 + 1], t[k * 4 + 2]],
          much: t[k * 4 + 3],
        };
      }).filter((l) => l.much > 0),
    ),
  ...shops.map(([ax, ay, bx, by, base]): Lit => {
    const long = Math.hypot(bx - ax, by - ay) || 1;
    return {
      x: (ax + bx) / 2 + ((by - ay) / long) * SHOP.out,
      y: (ay + by) / 2 - ((bx - ax) / long) * SHOP.out,
      z: base,
      high: SHOP.high,
      tone: SHOP.tone,
      much: SHOP.much,
    };
  }),
];
/** Paints the lights as they fall on the ground: full under a lamp, and less with the square of the way. Colours are kept as their roots, and the last number is how high the lamps of a place hang. */
export const painted = (
  lamps: readonly Lit[],
  { x0, y0, wide, texel, low, span }: Sheet,
  sums: Float32Array,
  into: Uint8Array,
): void => {
  sums.fill(0);
  let lows = 0,
    many = 0;
  for (const { x, y, z, high, tone, much } of lamps) {
    const cx = (x - x0) / texel - 0.5,
      cy = (y - y0) / texel - 0.5,
      r = Math.ceil((high * FAR) / texel);
    if (cx < -r || cy < -r || cx > wide + r || cy > wide + r) continue;
    lows += z;
    many += 1;
    for (let j = Math.max(0, Math.ceil(cy - r)); j <= Math.min(wide - 1, cy + r); j += 1)
      for (let i = Math.max(0, Math.ceil(cx - r)); i <= Math.min(wide - 1, cx + r); i += 1) {
        const d = (((i - cx) ** 2 + (j - cy) ** 2) * texel * texel) / (high * high),
          w = much * Math.max(0, (1 + d) ** -1.1 - 0.036),
          o = (j * wide + i) * 5;
        sums[o] += tone[0] * w;
        sums[o + 1] += tone[1] * w;
        sums[o + 2] += tone[2] * w;
        sums[o + 3] += z * w;
        sums[o + 4] += w;
      }
  }
  const byte = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255))),
    usual = byte(((many ? lows / many : 70) - low) / span);
  for (let k = 0; k < wide * wide; k += 1) {
    const o = k * 5,
      w = sums[o + 4];
    for (let c = 0; c < 3; c += 1) into[k * 4 + c] = byte(Math.sqrt(sums[o + c] / FULLEST));
    into[k * 4 + 3] = w > 0.004 ? byte((sums[o + 3] / w - low) / span) : usual;
  }
};
