import { chance } from "./rules.ts";

/** x, y, turn, width, depth, foot, height of the street, height over the street. */
export type Tower = number[];
/** A block of a tower: middle, foot, turn; width, depth, height, cut corners; seed, kind of front, share of lit windows, warmth. */
export interface Piece {
  anchors: [number, number, number, number];
  x: number;
  y: number;
  z: number;
  turn: number;
  w: number;
  d: number;
  h: number;
  cut: number;
  seed: number;
  front: number;
  lit: number;
  tone: number;
}
const FRONT = { panes: 0, bands: 1, ribs: 2, blind: 3, light: 4, beacon: 5, bridge: 6 } as const;
const JOINT = 5,
  STEP = 0.84;
const local = (t: Tower, u: number, v: number): [number, number] => [
  t[0] + u * Math.cos(t[2]) - v * Math.sin(t[2]),
  t[1] + u * Math.sin(t[2]) + v * Math.cos(t[2]),
];
/** A tower as blocks stacked on a real roof: each higher block is smaller or pushed aside, with a dark joint and at times a band of light between. No block reaches beyond the footprint by more than an eighth. */
export const stackOf = (t: Tower): Piece[] => {
  const [, , turn, w, d, foot, street, high] = t,
    out: Piece[] = [],
    luck = (k: number) => chance(t[0] * 0.37 + k * 7.3, t[1] * 0.61 - k * 3.1),
    top = street + high,
    tiers = 3 + Math.floor(luck(1) * 3),
    shifts = luck(2) < 0.45,
    front = Math.floor(luck(3) * 3),
    slimmest = Math.min(w, d),
    cut = luck(4) < 0.4 ? slimmest * (0.1 + 0.16 * luck(5)) : 0,
    tone = luck(6);
  const add = (
    u: number,
    v: number,
    z: number,
    a: number,
    b: number,
    h: number,
    kind: number,
    more: Partial<Piece> = {},
  ) => {
    const [x, y] = local(t, u, v);
    out.push({
      anchors: [t[0], t[1], t[0], t[1]],
      x,
      y,
      z,
      turn,
      w: a,
      d: b,
      h,
      cut: Math.min(cut, Math.min(a, b) * 0.3),
      seed: luck(out.length + 20),
      front: kind,
      lit: 0.3 + 0.4 * luck(out.length + 40),
      tone,
      ...more,
    });
  };
  let z = foot,
    a = w,
    b = d,
    u = 0,
    v = 0;
  const parts = Array.from({ length: tiers }, (_, k) => (1.35 - 0.22 * k) * (0.75 + 0.5 * luck(k + 8))),
    sum = parts.reduce((p, q) => p + q, 0),
    room = top - foot;
  parts.forEach((part, k) => {
    const h = (room * part) / sum - JOINT;
    add(u, v, z, a, b, h, k === tiers - 1 && luck(9) < 0.3 ? FRONT.blind : (front + (luck(k + 60) < 0.25 ? 1 : 0)) % 3);
    if (a > 30 && luck(k + 70) < 0.6)
      for (const side of [-1, 1])
        add(u + side * (a / 2 + 0.4), v, z, 2.2, b * 0.34, h + JOINT * 0.7, FRONT.blind, { cut: 0 });
    z += h;
    if (k < tiers - 1) {
      add(u, v, z, a * 0.88, b * 0.88, JOINT, luck(k + 80) < 0.4 ? FRONT.light : FRONT.blind);
      z += JOINT;
      const narrow = luck(k + 90) < 0.5,
        na = Math.max(13, a * (narrow || shifts ? STEP : 0.97)),
        nb = Math.max(13, b * (narrow && !shifts ? 0.97 : STEP));
      if (shifts) {
        u = (luck(k + 100) - 0.5) * (w - na) * 1.25;
        v = (luck(k + 110) - 0.5) * (d - nb) * 1.25;
      }
      a = Math.min(a, na);
      b = Math.min(b, nb);
    }
  });
  add(u, v, z, a * 0.62, b * 0.62, 6 + 9 * luck(12), FRONT.blind);
  const mast = high > 180 || luck(13) < 0.35 ? 18 + 0.16 * high * luck(14) : 0;
  if (mast) {
    add(u + a * 0.12, v, z, 1.5, 1.5, mast + 8, FRONT.blind, { cut: 0 });
    add(u + a * 0.12, v, z + mast + 8, 2.2, 2.2, 2.2, FRONT.beacon, { cut: 0 });
  } else add(u + a * 0.4, v + b * 0.4, z, 1.8, 1.8, 1.8, FRONT.beacon, { cut: 0 });
  return out;
};
/** Bridges between towers that stand near each other: few, high, and never more than two at one tower. */
export const bridgesOf = (towers: readonly Tower[], most = 95): Piece[] => {
  const used = new Map<Tower, number>(),
    out: Piece[] = [];
  towers.forEach((a, k) => {
    for (const b of towers.slice(k + 1)) {
      const far = Math.hypot(a[0] - b[0], a[1] - b[1]),
        low = Math.min(a[6] + a[7], b[6] + b[7]),
        foot = Math.max(a[5], b[5]);
      if (far > most || (used.get(a) ?? 0) > 1 || (used.get(b) ?? 0) > 1 || low - foot < 60) continue;
      const luck = chance(a[0], b[1]);
      if (luck > 0.62) continue;
      used.set(a, (used.get(a) ?? 0) + 1);
      used.set(b, (used.get(b) ?? 0) + 1);
      out.push({
        anchors: [a[0], a[1], b[0], b[1]],
        x: (a[0] + b[0]) / 2,
        y: (a[1] + b[1]) / 2,
        z: foot + (low - foot) * (0.22 + 0.4 * luck),
        turn: Math.atan2(b[1] - a[1], b[0] - a[0]),
        w: far,
        d: 8 + 6 * luck,
        h: 7 + 7 * chance(luck, 3),
        cut: 0,
        seed: luck,
        front: FRONT.bridge,
        lit: 0.75,
        tone: 0.2,
      });
    }
  });
  return out;
};
/** Upright signs as tall as many floors, on the lowest block of some towers: middle of the wall, how wide and tall, and which word. ratio says how long a word is for its height. */
export const bannersOf = (
  towers: readonly Tower[],
  ratios: readonly number[],
  share = 0.42,
): {
  x: number;
  y: number;
  z: number;
  ux: number;
  uy: number;
  wide: number;
  tall: number;
  says: number;
  own: number;
}[] =>
  towers.flatMap((t) => {
    const luck = (k: number) => chance(t[0] + k * 5.7, t[1] - k * 2.3),
      [low] = stackOf(t);
    return [0, 1, 2, 3].flatMap((face) => {
      if (luck(face) > share) return [];
      const along = face % 2 === 0,
        [half, off] = along ? [t[3] / 2, t[4] / 2] : [t[4] / 2, t[3] / 2],
        says = Math.floor(luck(face + 10) * ratios.length),
        tall = Math.min(low.h * 0.86, 40 + 55 * luck(face + 20)),
        wide = tall / ratios[says] / 0.74;
      if (wide > half * 1.5 || wide > 24 || tall < 22) return [];
      const s = (luck(face + 30) - 0.5) * (half * 1.6 - wide),
        side = face < 2 ? 1 : -1,
        [x, y] = along ? local(t, s, side * (off + 1)) : local(t, side * (off + 1), s),
        a = t[2] + (along ? 0 : Math.PI / 2);
      return [
        {
          x,
          y,
          z: t[5] + 4 + (low.h - tall - 6) * luck(face + 40),
          ux: Math.cos(a),
          uy: Math.sin(a),
          wide,
          tall,
          says,
          own: luck(face + 50),
        },
      ];
    });
  });
