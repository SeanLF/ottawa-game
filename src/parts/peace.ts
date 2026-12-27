// @ts-nocheck
/**
 * Reconciliation, the Peacekeeping Monument of 1992, by Jack Harman, Richard Henriquez and Cornelia Hahn Oberlander: two walls of pale stone that meet in the west, with a soldier, an observer and a signaller of bronze on them.
 * Places of the walls from the map, heights from the laser scan of 2020, steps, words and figures from photos on Wikimedia Commons (Monumentoemottawa.JPG, Ottawamonumentcanada.jpg, Ottawa Peacekeeping Monument.JPG).
 */
import { letters } from "./extras.ts";
import { frameOf, pen } from "./classic.ts";
import { standing } from "./standing.ts";
import { statue } from "./statues.ts";
import { word } from "./word.ts";

const STONE = [0.5, 0.475, 0.43],
  DARK = [0.27, 0.25, 0.22],
  BRONZE = [0.06, 0.047, 0.036],
  CUT = [0.13, 0.12, 0.1],
  TALL = 1.3;
const APEX = [-7.6, 901.6],
  EAST = [1.75, 901.25],
  SOUTH = [8.4, 896.1];
/** Outlines that nobody walks through: the two walls as one wedge, the wall with the words, the low walls by the stairs and to the south. */
const along = ([a, b], [c, d], half) => {
  const l = Math.hypot(c - a, d - b),
    n = [((d - b) / l) * half, ((a - c) / l) * half];
  return [
    [a + n[0], b + n[1]],
    [c + n[0], d + n[1]],
    [c - n[0], d - n[1]],
    [a - n[0], b - n[1]],
  ];
};
export const WALLS = {
  north: along(EAST, [-3, 901.45], 0.55),
  south: along(SOUTH, [-2.4, 899.9], 0.5),
  words: along([5.5, 902.7], [10.8, 899.6], 0.5),
  stairs: along([15.1, 899.5], [32.7, 899.5], 0.45),
  low: along([10.5, 894.1], [34.9, 886.6], 0.45),
};
export const peace = (s, x, y, detail) => {
  const d = pen(s, frameOf(0, [0, 0]));
  /** A wall of pale stone on a dark foot. */
  const wall = (from, to, half, tops, open = undefined) => {
    const w = standing(d, from, to, half, tops, { open, tone: STONE });
    if (detail)
      for (const e of [-1, 1])
        s.bar(w.at(open?.[0] ?? 0, e, 0.04), w.at(w.l, e, 0.04), 0.16, "granite", [0, 0, 1], 0.3, DARK);
    return w;
  };
  const long = Math.hypot(EAST[0] - APEX[0], EAST[1] - APEX[1]);
  const north = wall(
    APEX,
    EAST,
    0.55,
    [
      [0, 4.1],
      [3.1, 4.1],
      [6.3, 2.5],
      [long, 2.5],
    ],
    [4.6, 1.65],
  );
  const south = wall(
    APEX,
    SOUTH,
    0.5,
    [
      [0, 4.1],
      [4.1, 4.1],
      [4.8, 3.65],
      [6.7, 3.65],
      [7.3, 3.2],
      [9.2, 3.2],
      [10.0, 2.7],
      [16.95, 2.35],
    ],
    [5.1, 1.65],
  );
  const words = wall([5.5, 902.7], [10.8, 899.6], 0.5, [
    [0, 2.35],
    [2.6, 2.45],
    [6.14, 2.4],
  ]);
  wall([15.1, 899.5], [32.7, 899.5], 0.45, [
    [0, 1.8],
    [17.6, 1.8],
  ]);
  wall([10.5, 894.1], [34.9, 886.6], 0.45, [
    [0, 2.35],
    [25.5, 2.2],
  ]);
  const feet = (wallOf, u, z) => wallOf.at(u, 0, z),
    soldier = (name, place, face, held) =>
      statue(s, name, place, face, TALL, "bronze", BRONZE, detail, detail ? held : undefined);
  soldier("sentry", feet(north, 8.35, 2.5), 72, ({ rod }) => {
    rod([-0.27, 1.25, 0.02], [-0.33, 0.62, 0.1], 0.045, [0, 0, 1], 0.1);
    rod([-0.33, 0.62, 0.1], [-0.36, 0.36, 0.13], 0.025);
    rod([-0.29, 1.0, 0.05], [-0.27, 0.93, 0.2], 0.035, [1, 0, 0], 0.07);
    rod([-0.25, 1.28, 0.0], [-0.12, 1.5, 0.08], 0.02, [0, 0, 1], 0.05);
  });
  soldier("observer", feet(south, 8.05, 3.2), 250, ({ rod }) => {
    for (const e of [-0.035, 0.035]) rod([e, 1.57, 0.17], [e, 1.57, 0.31], 0.05);
  });
  soldier("signaller", feet(south, 5.75, 3.65), 172, ({ rod }) => {
    rod([0, 0.62, -0.26], [0, 1.18, -0.2], 0.36, [0, 0, 1], 0.24);
    rod([0, 0.5, -0.24], [0, 0.66, -0.26], 0.42, [0, 0, 1], 0.2);
    rod([-0.12, 1.1, -0.3], [-0.12, 2.25, -0.72], 0.018);
  });
  if (!detail) return;
  const say = (wallOf, side, lines) => {
    const face = (Math.atan2(wallOf.n[1] * side, wallOf.n[0] * side) * 180) / Math.PI;
    for (const [text, u, z, high] of lines)
      letters(
        s,
        { at: wallOf.at(u, side * 1.004, 0).slice(0, 2), face, from: z, out: 0.012, look: "boards", tone: CUT },
        word(text, high),
        false,
      );
  };
  say(south, 1, [
    ["RECONCILIATION", 7.6, 2.62, 0.24],
    ["RECONCILIATION", 9.4, 2.2, 0.24],
  ]);
  const half = (text, high) => {
      const u = word(text, high).points.map((p) => p[0]);
      return (Math.max(...u) - Math.min(...u)) / 2;
    },
    e = 9.4 - half("RECONCILIATION", 0.24) + 2 * half("R", 0.24) + half("E", 0.24) + 0.05;
  s.bar(
    south.at(e - 0.02, 1.02, 2.2 + 0.27),
    south.at(e + 0.05, 1.02, 2.2 + 0.33),
    0.03,
    "boards",
    [...south.n, 0],
    0.02,
    CUT,
  );
  say(words, -1, [
    ["IN THE SERVICE", 3.95, 1.62, 0.17],
    ["OF PEACE", 3.6, 1.36, 0.17],
    ["AU SERVICE", 2.35, 1.62, 0.17],
    ["DE LA PAIX", 2.35, 1.36, 0.17],
  ]);
};
