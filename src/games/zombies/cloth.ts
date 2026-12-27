/** One ring of a sleeve: `u` along the arm from 0 at the shoulder to 1 at the wrist, its radius in metres, how light it is, whether it is smooth, whether it is of the shirt, and whether a new piece of cloth begins after it. */
export interface Row {
  u: number;
  r: number;
  tint: number;
  plain?: true;
  shirt?: true;
  ends?: true;
}
const WIDE = [
    [0, 0.074],
    [0.45, 0.062],
    [0.55, 0.061],
    [0.9, 0.046],
    [1.2, 0.045],
  ] as const,
  CUFF = 0.86,
  END = 1.0,
  STEPS = 26;
const radius = (u: number): number => {
  const k = Math.max(0, WIDE.findIndex(([at]) => at > u) - 1),
    [a, r] = WIDE[k],
    [b, s] = WIDE[k + 1] ?? WIDE[k];
  return b === a ? r : r + (s - r) * Math.max(0, Math.min(1, (u - a) / (b - a)));
};
const near = (u: number, at: number, wide: number): number => Math.exp(-(((u - at) / wide) ** 2));
/** How far a fold pushes the cloth out there: many at the elbow, a few long ones above the cuff. */
export const ring = (u: number, a: number): number =>
  1 +
  0.085 * near(u, 0.5, 0.12) * Math.sin(u * 95 + Math.sin(a) * 2.2) +
  0.045 * near(u, 0.78, 0.09) * Math.sin(u * 120 + Math.cos(a) * 2.6) +
  0.03 * Math.sin(a * 3 + u * 9);
/** All rings of a sleeve from the shoulder to the hand. The cuff lies on top and is folded in at its mouth, so that nobody looks into an empty tube. */
export const along = (shirt: boolean): Row[] => {
  const cloth = Array.from({ length: STEPS + 1 }, (_, k): Row => {
      const u = (k / STEPS) * (CUFF + 0.01);
      return { u, r: radius(u), tint: 1 };
    }),
    r = radius(CUFF);
  return [
    ...cloth.slice(0, -1),
    { ...cloth[STEPS], ends: true },
    { u: CUFF, r: r - 0.002, tint: 0.55 },
    { u: CUFF, r: r + 0.0045, tint: 0.82, plain: true },
    { u: CUFF + 0.012, r: r + 0.0055, tint: 0.95, plain: true },
    { u: END - 0.01, r: r + 0.0045, tint: 0.95, plain: true },
    { u: END, r: r + 0.002, tint: 0.9, plain: true },
    { u: END, r: r - 0.006, tint: 0.5, plain: true },
    { u: END - 0.05, r: r - 0.012, tint: 0.3, plain: true, ends: true },
    ...(shirt
      ? [
          { u: END - 0.03, r: r - 0.0075, tint: 1 },
          { u: END + 0.03, r: r - 0.0085, tint: 1 },
          { u: END + 0.032, r: r - 0.0105, tint: 0.8 },
          { u: END, r: r - 0.0125, tint: 0.4 },
        ].map((one): Row => ({ ...one, plain: true, shirt: true }))
      : []),
  ];
};
