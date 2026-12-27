// @ts-nocheck
/**
 * The City Registry Office of 1874, 70 Nicholas Street, at the place it was moved to in July 2023: 17.5 m along the street towards Daly Avenue and 1.5 m away from it (Marrs and others, 15th Canadian Masonry Symposium). Its old place and its length are from the laser scan, its heights from B. Padolsky's drawing of 2021 in the heritage impact statement for 70 Nicholas, its look from photos on Wikimedia Commons (Ottawa City Registry Office - 01 to 09, Jeangagnon, CC BY-SA 4.0).
 * Points are [out, along]: metres before its front on Nicholas Street, and along the street from its middle towards Daly Avenue.
 */
import { frameOf, pen, sidesOf } from "./classic.ts";
import { arch, hood, pierced, spot } from "./walls.ts";
import { word } from "./word.ts";

export const FRAME = frameOf(30.9, [581.7, 492.2]),
  FOOT = 66.05;
const H = 4.4,
  BACK = -15.8,
  FLOOR = 0.95,
  EAVES = 6.15,
  RIDGE = 9.31,
  LEAN = 0.613,
  OUT = 1;
const BRICK = [0.56, 0.365, 0.175],
  STONE = [0.42, 0.37, 0.285],
  ROCK = [0.35, 0.335, 0.3],
  SLATE = [0.05, 0.05, 0.056],
  BLACK = [0.018, 0.02, 0.026],
  HOLE = [0.09, 0.065, 0.04];
export const RING = [
  [0, -H],
  [0, H],
  [BACK, H],
  [BACK, -H],
];
const opening = (mid, wide, z0, z1) => ({
  u0: mid - wide / 2,
  u1: mid + wide / 2,
  z0,
  z1,
  rise: wide / 2,
  grid: [2, 3],
  tone: BLACK,
});
const DOOR = opening(H, 1.06, FLOOR, 4.25),
  FRONT = [DOOR, opening(H - 2.72, 1.12, 1.58, 4.3), opening(H + 2.72, 1.12, 1.58, 4.3)];
export const registry = (s, x, y, detail) => {
  const d = pen(s, FRAME),
    sides = sidesOf(RING),
    [w] = sides,
    at = spot(w),
    skins = [
      [FLOOR, "masonry:0", ROCK],
      [EAVES, "masonry:1", BRICK],
    ],
    flat = (points, out, look, tone) =>
      d.face(
        points.map(([u, z]) => at(u, out, z)),
        w.n,
        look,
        tone,
        points.map(([u, z]) => [u, z, w.long, 1]),
      );
  const disc = (u, z, r, n) =>
    Array.from({ length: n }, (_, k) => [
      u + Math.cos((k / n) * Math.PI * 2) * r,
      z + Math.sin((k / n) * Math.PI * 2) * r,
    ]);
  [
    FRONT,
    [opening(8.3, 1.12, 1.76, 4.55)],
    [opening(H, 1.12, 1.76, 4.55)],
    [opening(-BACK - 8.3, 1.12, 1.76, 4.55)],
  ].forEach((holes, k) => {
    pierced(d, sides[k], { from: -2, to: EAVES, skins, holes, deep: 0.3 }, detail);
    if (k)
      for (const h of holes) {
        hood(d, sides[k], h, { wide: 0.32, out: 0.09, look: "masonry:3", tone: STONE }, detail);
        d.block(sides[k], h.u0 - 0.15, h.u1 + 0.15, h.z0 - 0.18, h.z0, 0, 0.09, "masonry:3", STONE, { top: true });
      }
  });
  d.belt(RING, -2, FLOOR, 0.12, "masonry:0", ROCK);
  for (const side of [sides[0], sides[2]]) {
    const p = spot(side);
    d.face([p(0, 0, EAVES), p(2 * H, 0, EAVES), p(H, 0, EAVES + H * LEAN)], side.n, "masonry:1", BRICK, [
      [0, EAVES, 2 * H, 1],
      [2 * H, EAVES, 2 * H, 1],
      [H, RIDGE, 2 * H, 1],
    ]);
  }
  const [u0, u1, edge] = [BACK - 0.7, 0.85, H + OUT],
    low = RIDGE - edge * LEAN;
  for (const e of [-1, 1]) {
    const up = Math.hypot(edge, edge * LEAN);
    d.face(
      [
        [u1, e * edge, low],
        [u0, e * edge, low],
        [u0, 0, RIDGE],
        [u1, 0, RIDGE],
      ],
      [0, e * LEAN, 1],
      "slate",
      SLATE,
      [
        [0, 0, 20, -up],
        [u1 - u0, 0, 20, -up],
        [u1 - u0, up, 20, -up],
        [0, up, 20, -up],
      ],
    );
    d.face(
      [
        [u1, e * edge, low - 0.34],
        [u0, e * edge, low - 0.34],
        [u0, e * edge, low],
        [u1, e * edge, low],
      ],
      [0, e],
      "boards",
      BLACK,
    );
    d.face(
      [
        [u1, e * edge, low - 0.34],
        [u0, e * edge, low - 0.34],
        [u0, e * H, EAVES],
        [u1, e * H, EAVES],
      ],
      [0, 0, -1],
      "boards",
      BLACK,
    );
    for (const [u, n] of [
      [u1, 1],
      [u0, -1],
    ]) {
      d.face(
        [
          [u, e * edge, low - 0.34],
          [u, e * edge, low],
          [u, 0, RIDGE],
          [u, 0, RIDGE - 0.46],
        ],
        [n, 0],
        "boards",
        BLACK,
      );
      d.face(
        [
          [u, e * edge, low - 0.34],
          [u, 0, RIDGE - 0.46],
          [n > 0 ? 0 : BACK, 0, RIDGE - 0.46],
          [n > 0 ? 0 : BACK, e * edge, low - 0.34],
        ],
        [0, -e * LEAN, -1],
        "boards",
        BLACK,
      );
    }
  }
  const stack = { a: [-6.7, -0.75], way: [0, 1], n: [1, 0], long: 1.5 },
    brick = (v0, v1, z0, z1, d0, d1, look, tone) => {
      d.block(stack, v0, v1, z0, z1, d0, d1, look, tone, { top: true, under: true });
      d.block({ a: [-6.7, 0.75], way: [0, -1], n: [-1, 0], long: 1.5 }, v0, v1, z0, z1, -d1, -d0, look, tone, {
        sides: false,
      });
    };
  brick(0, 1.5, 8.6, 9.75, 0, 1.3, "masonry:3", STONE);
  brick(0.12, 1.38, 9.75, 11.2, 0.12, 1.18, "masonry:1", BRICK);
  brick(-0.02, 1.52, 11.2, 11.45, -0.02, 1.32, "masonry:3", STONE);
  brick(0.06, 1.44, 11.45, 11.81, 0.06, 1.24, "masonry:3", STONE);
  d.block(w, 0, w.long, 5.76, 6.05, 0, 0.16, "masonry:3", STONE, { top: true, under: true });
  for (const h of FRONT) hood(d, w, h, { wide: 0.4, out: 0.13, look: "masonry:3", tone: STONE }, detail);
  if (!detail) {
    d.block(w, DOOR.u0 - 0.2, DOOR.u1 + 0.2, -0.5, FLOOR, 0, 1.2, "masonry:3", ROCK, { top: true });
    return;
  }
  d.block(w, 0, w.long, 5.04, 5.2, 0, 0.1, "masonry:3", STONE, { top: true, under: true });
  for (let k = 0; k < 15; k += 1) {
    const u = 0.45 + (k * (w.long - 0.9)) / 14;
    for (const [a, b] of [
      [0.17, 0.07],
      [0.07, 0.17],
    ])
      d.plate(w, u - a, u + a, 5.48 - b, 5.48 + b, 0.015, "flat", HOLE);
  }
  for (const h of FRONT) {
    const door = h === DOOR,
      foot = door ? FLOOR : h.z0 - 0.12,
      spring = h.z1 - h.rise,
      mid = (h.u0 + h.u1) / 2,
      r = h.rise;
    for (const e of [-1, 1]) {
      const a = mid + e * r,
        b = mid + e * (r + 0.36);
      d.block(w, Math.min(a, b), Math.max(a, b), foot, spring, 0, 0.12, "masonry:3", STONE);
      for (const z of door ? [FLOOR + 0.25, 2.02, 2.86, 3.6] : [foot + 0.05, 2.45, 3.45]) {
        const c = mid + e * (r + 0.42),
          q = mid + e * (r - 0.02);
        d.block(w, Math.min(c, q), Math.max(c, q), z - 0.2, z + 0.2, 0, 0.2, "masonry:3", STONE, {
          top: true,
          under: true,
        });
      }
    }
    for (const [t, tall] of [
      [0.25, 0.46],
      [0.5, door ? 0.72 : 0.62],
      [0.75, 0.46],
    ]) {
      const c = Math.cos(t * Math.PI),
        q = Math.sin(t * Math.PI),
        p = (g) => d.place(at(mid + c * (r + g), 0.12, spring + q * (r + g)));
      s.bar(p(0), p(tall), 0.27, "masonry:3", d.way([1, 0]), 0.2, STONE);
    }
    if (!door)
      d.block(w, h.u0 - 0.1, h.u1 + 0.1, h.z0 - 0.14, h.z0, 0, 0.16, "masonry:3", STONE, { top: true, under: true });
  }
  const leaf = -0.25;
  d.plate(w, DOOR.u0, DOOR.u1, FLOOR, 3.35, leaf, "boards", BLACK);
  for (const [a, b, z0, z1] of [
    [0.14, 0.46, 1.15, 1.85],
    [0.6, 0.92, 1.15, 1.85],
    [0.14, 0.46, 2.0, 3.2],
    [0.6, 0.92, 2.0, 3.2],
  ])
    d.block(
      w,
      DOOR.u0 + a,
      DOOR.u0 + b,
      z0,
      z1,
      leaf,
      leaf + 0.03,
      "boards",
      BLACK.map((v) => v * 1.7),
    );
  for (const e of [-1, 1]) {
    const t = (v) => EAVES + (H - Math.abs(v)) * LEAN;
    flat(
      [
        [H + e * H, EAVES],
        [H, t(0)],
        [H, t(0) - 0.32],
        [H + e * (H - 0.52), EAVES],
      ],
      0.08,
      "masonry:3",
      STONE,
    );
  }
  const name = { u0: H - 0.95, u1: H + 0.95, z1: EAVES + 0.85, rise: 0.95 },
    text = "CITY REGISTRY OFFICE",
    mid = [H, name.z1 - name.rise],
    rim = arch(name, 0.45);
  d.block(w, H - 1.5, H + 1.5, EAVES - 0.1, EAVES + 0.02, 0, 0.12, "masonry:3", STONE, { top: true });
  hood(d, w, name, { wide: 0.45, out: 0.1, look: "masonry:3", tone: STONE }, true);
  [...text].forEach((c, k) => {
    if (c === " ") return;
    const t = Math.PI * (0.955 - (0.91 * (k + 0.5)) / text.length),
      { points, faces } = word(c, 0.24),
      turn = ([u, v]) => {
        const g = 1.06 + v;
        return [mid[0] + Math.cos(t) * g + Math.sin(t) * u, mid[1] + Math.sin(t) * g - Math.cos(t) * u];
      };
    for (const f of faces)
      flat(
        f.map((q) => turn(points[q])),
        0.125,
        "masonry:3",
        STONE.map((v) => v * 0.62),
      );
  });
  for (const [u, z] of [
    [H, rim[5][1] + 0.62],
    [H - 2.15, EAVES + 0.62],
    [H + 2.15, EAVES + 0.62],
  ]) {
    flat(disc(u, z, 0.36, 16), 0.09, "masonry:3", STONE);
    flat(
      disc(u, z, 0.25, 14),
      0.1,
      "masonry:3",
      STONE.map((v) => v * 0.72),
    );
    for (const [a, b] of [
      [0.2, 0.02],
      [0.02, 0.2],
    ])
      flat(
        [
          [u - a, z - b],
          [u + a, z - b],
          [u + a, z + b],
          [u - a, z + b],
        ],
        0.11,
        "flat",
        BLACK,
      );
  }
  for (let k = 0; k < 4; k += 1)
    d.block(
      w,
      H - 0.75,
      H + 0.75,
      k ? (FLOOR * k) / 4 : -0.5,
      (FLOOR * (k + 1)) / 4,
      0,
      1.75 - k * 0.38,
      "masonry:3",
      ROCK,
      { top: true },
    );
  for (const e of [-1, 1]) {
    const u = H + e * 1.02;
    d.block(w, u - 0.27, u + 0.27, -0.5, 0.62, 0, 1.25, "masonry:3", ROCK, { top: true });
    d.block(w, u - 0.27, u + 0.27, 0.62, 1.02, 0, 0.72, "masonry:3", ROCK, { top: true });
  }
  d.block(w, 7.75, 8.25, 1.3, 1.62, 0, 0.04, "bronze", [0.12, 0.07, 0.035]);
};
