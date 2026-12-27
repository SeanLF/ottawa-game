// @ts-nocheck
/**
 * Two bronzes by Hamilton MacCarthy, as they stand on Kiweki Point since 2025: Samuel de Champlain of 1915, who holds up his astrolabe, on a low block of granite, and Kichi Zibi Innini, the kneeling scout, who was made for the foot of Champlain and looks over the river.
 * Places from OpenStreetMap, shapes after photos by zzptichka of 19 November 2026 (Fotoshi, CC BY 4.0) and by Michel Rathwell (Wikimedia Commons, CC BY 2.0). The bodies are Microsoft Rocketbox figures (MIT) in the pose of the statues; hats, cloth, hair and what they hold are added here. Sizes are estimates from the photos.
 */
import { boulder } from "./bands.ts";
import { PLACES } from "./kiweki.ts";
import { curve, tube } from "./maman.ts";
import { statue } from "./statues.ts";

const BRONZE = [0.055, 0.045, 0.036],
  GRANITE = [0.37, 0.35, 0.32],
  LIMESTONE = [0.47, 0.455, 0.42];
/** Cloth and tools in the space of a figure: x to its left, y up, z ahead. */
const kit = (s, { to, way }, detail) => {
  const put = ({ at, up, index }) =>
    s.mesh({ at: at.map(to), up: up.map(way), index, look: "bronze", tone: BRONZE }, 0, 0);
  return {
    rope: (points, sides = 6) => put(tube(detail ? curve(points, 4) : points, detail ? sides : 4)),
    /** Rings of [height, half width, half depth, middle x, middle z, share of the turn that is closed] from the foot up. */
    coat: (rings, { from = 0, turn = Math.PI * 2, folds = 0, deep = 0 } = {}) => {
      const n = detail ? 24 : 10,
        at = [],
        up = [],
        index = [];
      rings.forEach(([y, a, b, x = 0, z = 0], r) => {
        for (let k = 0; k <= n; k += 1) {
          const t = from + (turn * k) / n,
            f = 1 + deep * Math.cos(t * folds) * (1 - r / rings.length);
          at.push([x + Math.sin(t) * a * f, y, z + Math.cos(t) * b * f]);
          up.push([Math.sin(t), 0.15, Math.cos(t)]);
        }
      });
      for (let r = 1; r < rings.length; r += 1)
        for (let k = 0; k < n; k += 1) {
          const p = (r - 1) * (n + 1) + k,
            q = p + n + 1;
          index.push(p, p + 1, q, q, p + 1, q + 1);
        }
      put({ at, up, index });
    },
  };
};
/** A bent disc or ring that looks along z, such as an astrolabe. */
const wheel = ({ rope }, [x, y, z], r, thick) => {
  rope(
    Array.from({ length: 13 }, (_, k) => {
      const t = (k / 12) * Math.PI * 2;
      return [x + Math.sin(t) * r, y + Math.cos(t) * r, z, thick];
    }),
    5,
  );
};
export const champlain = (s, _x, _y, detail) => {
  const [x, y, z] = PLACES.champlain,
    face = 262,
    up = 0.62;
  boulder(s, [x, y, z], [2.0, 1.7, up], GRANITE, detail, { seed: 5, turn: face, peak: 3.4, rough: 0.07 });
  statue(s, "champlain", [x, y, z + up - 0.06], face, 1.55, "bronze", BRONZE, detail, (own) => {
    const k = kit(s, own, detail),
      { rope, coat } = k;
    coat(
      [
        [0.92, 0.33, 0.26],
        [1.02, 0.27, 0.21],
        [1.13, 0.2, 0.155],
      ],
      { folds: 6, deep: 0.05 },
    );
    coat([
      [1.07, 0.215, 0.17],
      [1.16, 0.205, 0.16],
    ]);
    for (const e of [-1, 1]) {
      coat(
        [
          [0.47, 0.085, 0.095, e * 0.13, e > 0 ? 0.02 : 0.08],
          [0.56, 0.135, 0.135, e * 0.13, e > 0 ? 0.03 : 0.09],
          [0.74, 0.14, 0.14, e * 0.115, 0.03],
          [0.92, 0.12, 0.13, e * 0.09, 0],
        ],
        { folds: 5, deep: 0.04 },
      );
      coat([
        [0.4, 0.095, 0.1, e * 0.13, e > 0 ? 0 : 0.08],
        [0.49, 0.125, 0.13, e * 0.13, e > 0 ? 0 : 0.08],
      ]);
    }
    coat([
      [1.715, 0.235, 0.24],
      [1.735, 0.24, 0.245],
      [1.76, 0.13, 0.135],
      [1.87, 0.1, 0.11],
      [1.89, 0.001, 0.001],
    ]);
    coat(
      [
        [0.78, 0.34, 0.34, 0.12, -0.2],
        [1.1, 0.3, 0.28, 0.08, -0.12],
        [1.42, 0.24, 0.18, 0.02, -0.03],
        [1.53, 0.15, 0.12, 0, 0],
      ],
      { from: Math.PI * 0.42, turn: Math.PI * 1.0, folds: 9, deep: 0.12 },
    );
    const hand = [-0.6, 2.15, 0.17];
    wheel(k, hand, 0.155, 0.017);
    rope([
      [hand[0] - 0.155, hand[1], hand[2], 0.016],
      [hand[0] + 0.155, hand[1], hand[2], 0.016],
    ]);
    rope([
      [hand[0], hand[1] - 0.2, hand[2], 0.014],
      [hand[0], hand[1] + 0.2, hand[2], 0.014],
    ]);
    rope([
      [hand[0] - 0.09, hand[1] + 0.11, hand[2] + 0.015, 0.018],
      [hand[0] + 0.09, hand[1] - 0.11, hand[2] + 0.015, 0.018],
    ]);
    rope([
      [0.33, 1.12, 0.06, 0.018],
      [0.36, 0.8, -0.1, 0.014],
      [0.4, 0.28, -0.32, 0.01],
    ]);
    rope([
      [0.26, 1.03, 0.1, 0.014],
      [0.42, 1.03, 0.0, 0.014],
    ]);
    rope([
      [-0.17, 1.46, 0.13, 0.022],
      [0.02, 1.28, 0.18, 0.02],
      [0.2, 1.08, 0.14, 0.02],
    ]);
    rope([
      [-0.05, 1.63, 0.13, 0.03],
      [0, 1.57, 0.15, 0.025],
      [0, 1.5, 0.155, 0.008],
    ]);
  });
};
export const innini = (s, _x, _y, detail) => {
  const [x, y, z] = PLACES.innini,
    face = 82,
    up = 0.62;
  boulder(s, [x, y, z + 0.08], [2.7, 2.0, up], LIMESTONE, detail, { seed: 9, turn: 20, peak: 2.6, rough: 0.12 });
  boulder(s, [x, y, z + up], [1.55, 1.0, 0.24], BRONZE, detail, {
    look: "bronze",
    seed: 21,
    turn: face,
    peak: 2.4,
    rough: 0.12,
  });
  statue(s, "innini", [x, y, z + up + 0.2], face, 1.35, "bronze", BRONZE, detail, (own) => {
    const { rope, coat } = kit(s, own, detail);
    coat(
      [
        [0.44, 0.2, 0.17, 0, 0.03],
        [0.58, 0.185, 0.15, 0, 0.01],
        [0.7, 0.165, 0.125],
      ],
      { folds: 7, deep: 0.08 },
    );
    coat(
      [
        [1.18, 0.12, 0.085, 0, 0.0],
        [1.3, 0.105, 0.1, 0, 0.055],
        [1.42, 0.098, 0.105, 0, 0.075],
        [1.5, 0.05, 0.06, 0, 0.08],
      ],
      { from: Math.PI * 0.45, turn: Math.PI * 1.1, folds: 11, deep: 0.05 },
    );
    for (const e of [-1, 1])
      rope([
        [e * 0.085, 1.4, 0.1, 0.03],
        [e * 0.115, 1.25, 0.1, 0.028],
        [e * 0.12, 1.08, 0.12, 0.022],
        [e * 0.12, 1.0, 0.125, 0.008],
      ]);
    for (const [a, l] of [
      [-0.03, 0.2],
      [0.035, 0.16],
    ])
      rope(
        [
          [a, 1.46, -0.01, 0.014],
          [a * 1.6, 1.46 + l * 0.6, -0.045, 0.028],
          [a * 2, 1.46 + l, -0.06, 0.006],
        ],
        4,
      );
    rope([
      [0.36, 0.03, 0.44, 0.014],
      [0.4, 0.45, 0.5, 0.02],
      [0.35, 0.95, 0.56, 0.022],
      [0.39, 1.35, 0.5, 0.018],
      [0.33, 1.56, 0.44, 0.01],
    ]);
    rope([
      [-0.16, 1.22, 0.02, 0.03],
      [-0.04, 1.02, 0.15, 0.036],
      [0.1, 0.82, 0.15, 0.034],
      [0.16, 0.7, 0.08, 0.03],
    ]);
    rope([
      [-0.18, 1.32, -0.12, 0.05],
      [-0.08, 1.02, -0.17, 0.052],
      [0.04, 0.74, -0.17, 0.04],
    ]);
    for (const e of [0, 1, 2])
      rope(
        [
          [-0.18 + e * 0.02, 1.32, -0.12, 0.008],
          [-0.21 + e * 0.035, 1.46 + e * 0.012, -0.12 - e * 0.015, 0.018],
        ],
        4,
      );
  });
};
