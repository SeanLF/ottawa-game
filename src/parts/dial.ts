/** The clock face of the Peace Tower as numbers, after a photo of the real one: Ottawa Peace Tower (l'horloge).JPG, Wikimedia Commons. The middle is 0,0, the rim is 1, right is x and up is y as somebody in front of the clock sees them. */
export type Point = readonly [number, number];
export interface Bar {
  from: Point;
  to: Point;
  wide: number;
}
export const NUMERALS = ["I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"] as const;
export const RINGS = { rim: [0.975, 0.05], minutes: [0.868, 0.022], middle: [0.588, 0.02] } as const;
const TOP = 0.852,
  FOOT = 0.612,
  STEP = 0.055,
  STROKE = 0.03,
  HAIR = 0.012;
/** The spot at so many degrees clockwise from the top. */
export const spot = (degrees: number, r: number): Point => {
  const t = (degrees * Math.PI) / 180;
  return [Math.sin(t) * r, Math.cos(t) * r];
};
/** Degrees clockwise from the top, for an hour of the day such as 9.6. */
export const hands = (hour: number) => ({
  hour: ((((hour % 12) + 12) % 12) / 12) * 360,
  minute: (((hour % 1) + 1) % 1) * 360,
});
/** Where a numeral stands. */
export const numeralAt = (hour: number) => (hour % 12) * 30;
/** The strokes of a numeral, from its left to its right: a five is two strokes that meet at the foot, a ten is one stroke with a small cross, as on the real face. */
const strokes = (numeral: string) => {
  const parts = [...numeral].flatMap((c) => (c === "V" ? ["left", "right"] : [c])),
    wide = (parts.length - 1) * STEP;
  return parts.map((kind, k) => ({ kind, x: k * STEP - wide / 2 }));
};
/** A numeral with its foot to the middle: across is measured clockwise. */
export const numeral = (hour: number): Bar[] => {
  const t = (numeralAt(hour) * Math.PI) / 180,
    at = (across: number, r: number): Point => [
      Math.sin(t) * r + Math.cos(t) * across,
      Math.cos(t) * r - Math.sin(t) * across,
    ];
  return strokes(NUMERALS[(hour + 11) % 12]).flatMap(({ kind, x }): Bar[] => {
    const serif = (r: number): Bar => ({ from: at(x - STROKE * 0.72, r), to: at(x + STROKE * 0.72, r), wide: 0.014 });
    if (kind === "left")
      return [
        { from: at(x, TOP), to: at(x, FOOT + 0.05), wide: STROKE },
        { from: at(x, FOOT + 0.05), to: at(x + STEP / 2, FOOT), wide: STROKE },
        serif(TOP),
      ];
    if (kind === "right")
      return [
        { from: at(x, TOP), to: at(x, FOOT + 0.05), wide: STROKE },
        { from: at(x, FOOT + 0.05), to: at(x - STEP / 2, FOOT), wide: STROKE },
        serif(TOP),
      ];
    const middle = (TOP + FOOT) / 2,
      ten: Bar[] =
        kind === "X" ? [{ from: at(x - STROKE * 0.95, middle), to: at(x + STROKE * 0.95, middle), wide: 0.03 }] : [];
    return [{ from: at(x, TOP), to: at(x, FOOT), wide: STROKE }, serif(TOP), serif(FOOT), ...ten];
  });
};
/** Two great triangles with their points at the even hours, and between them a small one that points at each odd hour. */
export const star = (r = RINGS.middle[0] - 0.008): Bar[] => {
  const line = (a: Point, b: Point): Bar => ({ from: a, to: b, wide: HAIR }),
    great = [0, 60].flatMap((turn) =>
      [0, 1, 2].map((k) => line(spot(turn + k * 120, r), spot(turn + (k + 1) * 120, r))),
    );
  return [
    ...great,
    ...[1, 3, 5, 7, 9, 11].flatMap((hour) =>
      [-15, 15].map((side) => line(spot(hour * 30, r), spot(hour * 30 + side, r * Math.SQRT1_2))),
    ),
  ];
};
/** The ring of the minutes: a bar for each, and a small cross at the hours. */
const minutes = (): Bar[] =>
  Array.from({ length: 60 }, (_, k) => k).flatMap((k): Bar[] => {
    const low = RINGS.minutes[0],
      high = RINGS.rim[0];
    if (k % 5) return [{ from: spot(k * 6, low), to: spot(k * 6, high), wide: HAIR }];
    const middle = (low + high) / 2,
      across = (e: number) => spot(k * 6 + e, middle);
    return [
      { from: spot(k * 6, low + 0.016), to: spot(k * 6, high - 0.016), wide: 0.018 },
      { from: across(-1.9), to: across(1.9), wide: 0.018 },
    ];
  });
export const bars = (): Bar[] => [...minutes(), ...star(), ...NUMERALS.flatMap((_, k) => numeral(k + 1))];
