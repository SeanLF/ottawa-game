// @ts-nocheck
/**
 * Rideau Registry, the 21-storey house behind the City Registry Office, opened in November 2026 (Zeidler Architecture and NEUF). No open photo of the finished house was found: this follows the approved drawings in the City's planning file (site plan and views in the planning rationale of November 2021, project description of April 2022), so colours and balconies may differ from what was built. Two wings with a bend between them; three storeys of glass at the foot, where the back third of the old office stands inside.
 * The same frame as registry.ts: [out, along], metres before the front of the Registry Office and along Nicholas Street towards Daly Avenue.
 */
import { pen, sidesOf } from "./classic.ts";
import { letters } from "./extras.ts";
import { FRAME } from "./registry.ts";
import { word } from "./word.ts";

const WHITE = [0.72, 0.72, 0.7],
  BLACK = [0.028, 0.03, 0.033],
  STONE = [0.075, 0.073, 0.072],
  SLAB = [0.5, 0.5, 0.48],
  RAIL = [0.58, 0.63, 0.63],
  BRONZE = [0.06, 0.05, 0.042];
const LOW = 11.5,
  EACH = 2.95,
  STOREYS = [17, 18],
  NORTH = [
    [-9.8, -7.7],
    [-9.8, 27.1],
    [-28.6, 27.1],
    [-28.6, -11.3],
  ],
  SOUTH = [
    [1.3, -49.8],
    [-8.8, -10.7],
    [-27.7, -15.7],
    [-10.7, -56.3],
  ],
  LINK = [
    [-12, -12.5],
    [-12, -7],
    [-25, -10],
    [-25, -16],
  ];
const HALL = [
    [-12.4, -9.5],
    [-12.4, 25.6],
    [-28.6, 25.6],
    [-28.6, -11.3],
  ],
  GATE = [
    [-10.2, 11],
    [-10.2, 26.6],
    [-28.6, 26.6],
    [-28.6, 11],
  ],
  SIGN = [
    [-8.6, 10.6],
    [-8.6, 28.4],
    [-28.6, 28.4],
    [-28.6, 10.6],
  ];
/** What keeps people, trees and furniture out: the walls at the ground. */
export const RINGS = [
  SOUTH,
  GATE,
  [
    [-12.4, -9.5],
    [-12.4, 11],
    [-28.6, 11],
    [-28.6, -11.3],
  ],
];
export const rideau = (s, x, y, detail) => {
  const d = pen(s, FRAME);
  const glass = (w, u0, u1, z0, z1, look, seed = 0, out = 0) => {
    const at = (u, z) => [w.a[0] + w.way[0] * u + w.n[0] * out, w.a[1] + w.way[1] * u + w.n[1] * out, z],
      wide = u1 - u0 + seed * 0.001,
      tall = z1 - z0;
    d.face([at(u0, z0), at(u1, z0), at(u1, z1), at(u0, z1)], w.n, look, undefined, [
      [0, 0, wide, tall],
      [u1 - u0, 0, wide, tall],
      [u1 - u0, tall, wide, tall],
      [0, tall, wide, tall],
    ]);
  };
  const balcony = (w, u0, u1, z, out) => {
    if (!detail) {
      d.plate(w, u0, u1, z - 0.2, z + 0.95, out, "plaster", RAIL);
      return;
    }
    d.block(w, u0, u1, z - 0.2, z, 0, out, "plaster", SLAB, { top: true, under: true });
    glass(w, u0 + 0.05, u1 - 0.05, z + 0.05, z + 1.08, "curtain:3", 0, out - 0.06);
    for (const [u, e] of [
      [u0 + 0.05, -1],
      [u1 - 0.05, 1],
    ]) {
      const p = (o, h) => [w.a[0] + w.way[0] * u + w.n[0] * o, w.a[1] + w.way[1] * u + w.n[1] * o, h];
      d.face(
        [p(0, z + 0.05), p(out - 0.06, z + 0.05), p(out - 0.06, z + 1.08), p(0, z + 1.08)],
        [w.way[0] * e, w.way[1] * e],
        "curtain:3",
        undefined,
        [
          [0, 0, out, 1],
          [out, 0, out, 1],
          [out, 1, out, 1],
          [0, 1, out, 1],
        ],
      );
    }
  };
  const [north, south] = [NORTH, SOUTH].map(sidesOf);
  [
    [NORTH, north, STOREYS[0]],
    [SOUTH, south, STOREYS[1]],
  ].forEach(([ring, sides, floors], wing) => {
    const top = LOW + floors * EACH;
    sides.forEach((w, q) => {
      if (!detail) {
        glass(w, 0, w.long, LOW, top, "curtain:1");
        return;
      }
      for (let k = 0; k < floors; k += 1) {
        const z = LOW + k * EACH;
        glass(w, 0, w.long, z + 0.3, z + EACH, "curtain:1", k + q * 20 + wing * 90);
        d.plate(w, 0, w.long, z, z + 0.3, 0.02, "metal", wing ? BRONZE : SLAB);
      }
    });
    for (let k = 1; k < floors; k += 1) {
      const z = LOW + k * EACH;
      if (!wing) {
        balcony(sides[0], 0.6, 20.8, z, 1.7);
        balcony(sides[1], 0, sides[1].long, z, 1.7);
        continue;
      }
      const w = sides[0],
        bay = (w.long - 1.4) / 8;
      for (let q = k % 2; q < 8; q += 2)
        balcony(w, q * bay + 0.15, Math.min((q + 1) * bay + 0.9, w.long - 1.2), z, 1.7);
    }
    if (wing) {
      d.belt(ring, top, top + 1.9, 0.35, "metal", BLACK);
      d.lid(ring, top + 0.4, "flat");
      d.block(sides[0], sides[0].long - 1, sides[0].long, LOW - 3.3, top + 1.9, 0, 1.75, "metal", BLACK, {
        top: true,
        under: true,
      });
      d.block(sides[0], 0, sides[0].long, top - 0.1, top + 1.9, 0, 1.75, "metal", BLACK, { top: true, under: true });
    } else {
      d.belt(ring, top - 0.1, top + 0.9, 1.8, "plaster", WHITE, (q) => q < 2);
      d.belt(ring, top - 0.1, top + 0.9, 0.1, "plaster", WHITE, (q) => q > 1);
      d.lid(ring, top + 0.85, "flat");
      d.block(sides[0], 0, 0.6, LOW - 0.8, top, 0, 1.75, "plaster", WHITE, { under: true });
      d.belt(ring, LOW - 0.8, LOW + 0.25, 1.8, "plaster", WHITE, (q) => q < 2);
    }
  });
  const crown = [
      [-9.5, -26.5],
      [-12.4, -15.6],
      [-16.3, -16.6],
      [-13.4, -27.5],
    ],
    over = LOW + STOREYS[1] * EACH;
  for (const w of sidesOf(crown)) d.plate(w, 0, w.long, over, over + 3.2, 0, "metal", BRONZE);
  d.lid(crown, over + 3.2, "flat");
  for (const w of sidesOf(LINK)) d.plate(w, 0, w.long, -2, LOW + STOREYS[0] * EACH, 0, "metal", BLACK);
  d.lid(LINK, LOW + STOREYS[0] * EACH, "flat");
  d.face(
    NORTH.map((p) => [...p, LOW - 0.8]),
    [0, 0, -1],
    "plaster",
    WHITE,
  );
  d.face(
    SOUTH.map((p) => [...p, LOW - 0.02]),
    [0, 0, -1],
    "plaster",
    WHITE,
  );
  for (const w of sidesOf(HALL)) glass(w, 0, w.long, -2, LOW - 0.8, "curtain:2");
  for (const w of sidesOf(GATE)) glass(w, 0, w.long, -2, 7, "curtain:2");
  d.belt(GATE, 7, 8.2, 1.7, "metal", BRONZE, (q) => q < 2);
  d.lid(SIGN, 8.2, "flat");
  d.face(
    SIGN.map((p) => [...p, 7]),
    [0, 0, -1],
    "plaster",
    WHITE,
  );
  d.turned(
    [-9.4, 27.5],
    [
      [0.32, -1],
      [0.32, 7],
    ],
    detail ? 14 : 6,
    "plaster",
    WHITE,
  );
  const [street, , , end] = south,
    back = [south[1], south[2]],
    frame = (u0, u1, z1, look, tone) => {
      d.plate(street, u0, u1, -2, z1, 0.05, look, tone);
      if (detail)
        for (const [a, b, z0, z2] of [
          [u0 - 0.15, u0, -2, z1 + 0.15],
          [u1, u1 + 0.15, -2, z1 + 0.15],
          [u0, u1, z1, z1 + 0.15],
        ])
          d.block(street, a, b, z0, z2, 0, 0.14, "metal", BLACK);
    };
  for (const w of [end, ...back]) d.plate(w, 0, w.long, -2, 7, 0, "masonry:3", STONE);
  d.plate(street, 0, 24.2, -2, 7, 0, "masonry:3", STONE);
  glass(street, 24.2, street.long, -2, 7, "curtain:2");
  frame(0.8, 5.6, 4.1, "ribbed", BLACK);
  frame(7.2, 14.6, 4.6, "ribbed", BLACK);
  frame(16.8, 22.4, 3.4, "ribbed", BLACK);
  for (const w of south) {
    d.plate(w, 0, w.long, 7, 8.2, 0.06, "metal", BRONZE);
    glass(w, 0, w.long, 8.2, LOW, "curtain:1", 7);
  }
  if (!detail) return;
  for (const [w, from, to, each] of [
    [sidesOf(HALL)[0], 5, 20, 3.4],
    [sidesOf(GATE)[0], 0, 15.6, 2.6],
    [street, 24.2, street.long, 2.7],
  ])
    for (let u = from; u <= to + 0.01; u += each)
      d.block(w, u - 0.05, u + 0.05, -1, w === sidesOf(HALL)[0] ? LOW - 0.8 : 7, 0, 0.14, "metal", BLACK);
  const say = (w, u, text, z, high, out) => {
    const p = d.place([w.a[0] + w.way[0] * u + w.n[0] * out, w.a[1] + w.way[1] * u + w.n[1] * out]),
      n = d.way([...w.n]);
    letters(
      s,
      {
        at: p.slice(0, 2),
        face: (Math.atan2(n[1], n[0]) * 180) / Math.PI,
        from: z,
        out: 0.05,
        look: "boards",
        tone: WHITE,
      },
      word(text, high),
      detail,
    );
  };
  say(sidesOf(GATE)[0], 9.4, "Rideau Centre", 7.36, 0.62, 1.7);
};
