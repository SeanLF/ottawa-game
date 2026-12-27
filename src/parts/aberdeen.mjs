/** The Aberdeen Pavilion of 1898: one long hall of steel and pressed metal under a curved silver roof with a row of windows along its top, a dome on the ridge, a tower on each corner and a front with a door in the middle of all four sides. aberdeen.json says where each measure is from. */
import place from "./aberdeen.json" with { type: "json" };
import { frameOf, pen, sidesOf } from "./classic.mjs";
import { cupola } from "./college.mjs";
import { letters } from "./extras.mjs";
import { pane, panel, pointed, reveal } from "./gothic.mjs";
import { hood, pierced, spot } from "./walls.mjs";
import { word } from "./word.mjs";

const FRAME = frameOf(place.turn, place.middle),
  [L, H] = place.half,
  EAVES = place.roof[0][1],
  SILL = place.band.from;
const CREAM = [0.6, 0.5, 0.3],
  TRIM = [0.33, 0.355, 0.31],
  SILVER = [0.44, 0.47, 0.49],
  SASH = [0.22, 0.09, 0.075],
  LEAF = [0.15, 0.06, 0.045],
  FOOT = [0.3, 0.29, 0.27],
  METAL = "plaster",
  INK = [0.09, 0.1, 0.085];
const range = (n) => Array.from({ length: n }, (_, k) => k),
  side = (a, b) => sidesOf([a, b])[0],
  box = (u0, u1, v0, v1) => [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ];
const SKINS = (to) => [
  [0.5, "concrete", FOOT, 0.08],
  [to, METAL, CREAM],
];
/** The four fronts: a wall from its left end to its right one, seen from outside, and how far it stands before the hall. */
const FRONTS = place.porches.map((p) => {
  const ends = {
      south: [
        [-p.wide, -p.out],
        [p.wide, -p.out],
      ],
      north: [
        [p.wide, p.out],
        [-p.wide, p.out],
      ],
      east: [
        [p.out, -p.wide],
        [p.out, p.wide],
      ],
      west: [
        [-p.out, p.wide],
        [-p.out, -p.wide],
      ],
    }[p.side],
    long = p.side === "south" || p.side === "north";
  return { ...p, long, w: side(...ends), deep: p.out - (long ? H : L), door: place.door[long ? "long" : "end"] };
});
/** Where its doors are: the middle of each on the ground of the city, the way out in degrees, half its width and its height. */
export const ABERDEEN_DOORS = FRONTS.map(({ side: name, w, door }) => ({
  side: name,
  at: FRAME.place([(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]).slice(0, 2),
  out: place.turn + { south: -90, north: 90, east: 0, west: 180 }[name],
  ...door,
}));

const moulding = (d, w, u0, u1, z0, z1, out, tone = TRIM) =>
  d.block(w, u0, u1, z0, z1, 0, out, "plaster", tone, { top: out > 0.12, under: out > 0.12 });
/** A flat pillar on a wall with a foot and a head. */
const pilaster = (d, w, u, z1, detail, wide = 0.55) => {
  moulding(d, w, u - wide / 2, u + wide / 2, 0, z1, 0.16);
  if (!detail) return;
  moulding(d, w, u - wide / 2 - 0.08, u + wide / 2 + 0.08, 0, 0.9, 0.24);
  moulding(d, w, u - wide / 2 - 0.1, u + wide / 2 + 0.1, z1 - 0.42, z1, 0.27);
};
const hole = (mid, half, z0, z1, rise, more = {}) => ({
  u0: mid - half,
  u1: mid + half,
  z0,
  z1,
  rise,
  look: "pane:1",
  tone: SASH,
  sash: SASH,
  grid: [3, 3],
  deep: 0.24,
  ...more,
});
const shingles = (d, a, b, u0, u1, look = "metal", tone = SILVER) => {
  const run = Math.hypot(b[0] - a[0], b[1] - a[1]),
    long = Math.abs(u1 - u0),
    n = [0, b[1] - a[1], Math.abs(a[0] - b[0])],
    s = Math.sign(a[0] + b[0]) || 1;
  d.face(
    [
      [u0, a[0], a[1]],
      [u1, a[0], a[1]],
      [u1, b[0], b[1]],
      [u0, b[0], b[1]],
    ],
    [0, s * Math.abs(n[1]), n[2]],
    look,
    tone,
    [
      [0, 0, long, -run],
      [long, 0, long, -run],
      [long, run, long, -run],
      [0, run, long, -run],
    ],
  );
};

/** The long hall: its low walls with a band of windows, the curved roof, and the raised windows over it. */
const hall = (d, detail) => {
  const { from, to, half, every } = place.band,
    up = place.roof,
    top = place.crest;
  for (const e of [-1, 1]) {
    const wide = FRONTS.find((f) => f.side === (e < 0 ? "south" : "north")).wide;
    for (const [u0, u1] of [
      [-L, -wide],
      [wide, L],
    ]) {
      const w = e < 0 ? side([u0, -H], [u1, -H]) : side([u1, H], [u0, H]),
        n = Math.floor((w.long - 0.8) / every),
        first = (w.long - n * every) / 2,
        mids = range(n).map((k) => first + every * (k + 0.5));
      pierced(
        d,
        w,
        {
          from: -1,
          to: EAVES,
          skins: SKINS(99),
          holes: detail
            ? mids.map((u) => hole(u, half, from, to, 0, { grid: [3, 4], deep: 0.16 }))
            : [hole(w.long / 2, w.long / 2 - 0.5, from, to, 0, { look: "curtain:1" })],
        },
        detail,
      );
      moulding(d, w, 0, w.long, from - 0.28, from, 0.14);
      moulding(d, w, 0, w.long, to, EAVES - 0.2, 0.1);
      moulding(d, w, 0, w.long, EAVES - 0.2, EAVES, 0.42);
      if (detail)
        range(n + 1).forEach((k) =>
          moulding(
            d,
            w,
            first + every * k - (k % 3 ? 0.11 : 0.2),
            first + every * k + (k % 3 ? 0.11 : 0.2),
            k % 3 ? from : 0.5,
            to,
            k % 3 ? 0.07 : 0.13,
          ),
        );
    }
    const line = [[H + 0.55, EAVES - 0.45], ...up.slice(1)].map(([v, z]) => [v * e, z]);
    for (let k = 1; k < line.length; k += 1)
      if (detail || k % 2 || k === line.length - 1) {
        const a = line[detail || k === 1 ? k - 1 : Math.max(0, k - 2)];
        shingles(d, a, line[k], -L - 0.35, L + 0.35);
      }
    const [v, z0] = up.at(-1),
      z1 = top[0][1],
      w = e < 0 ? side([-L, -v], [L, -v]) : side([L, v], [-L, v]),
      n = Math.floor(w.long / every),
      first = (w.long - n * every) / 2;
    pierced(
      d,
      w,
      {
        from: z0 - 0.4,
        to: z1,
        skins: [[99, "plaster", TRIM]],
        holes: detail
          ? range(n).map((k) =>
              hole(first + every * (k + 0.5), half, z0 + 0.55, z1 - 0.45, 0, { grid: [2, 2], deep: 0.12 }),
            )
          : [hole(w.long / 2, w.long / 2 - 0.6, z0 + 0.55, z1 - 0.45, 0, { look: "curtain:1" })],
      },
      detail,
    );
    moulding(d, w, 0, w.long, z1 - 0.2, z1, 0.3);
    const cap = [[v + 0.55, z1 - 0.12], ...top.slice(1)].map(([q, z]) => [q * e, z]);
    for (let k = 1; k < cap.length; k += 1) shingles(d, cap[k - 1], cap[k], -L - 0.35, L + 0.35);
  }
  const { arch: big, flank, high } = place.ends,
    half2 = [...up, ...top],
    ring = [
      [0, -1],
      [2 * H, -1],
      ...half2.map(([v, z]) => [H + v, z]),
      ...half2
        .slice(0, -1)
        .reverse()
        .map(([v, z]) => [H - v, z]),
    ];
  for (const e of [-1, 1]) {
    const w = e < 0 ? side([-L, H], [-L, -H]) : side([L, -H], [L, H]);
    const rounds = [-1, 1].flatMap((q) =>
        [big, high].map((a) =>
          pointed({ mid: H + q * a.at, half: a.half, from: a.from, spring: a.spring, rise: a.half }, detail ? 6 : 3),
        ),
      ),
      flat = [-1, 1].flatMap((q) =>
        [-1, 1].map((o) => {
          const m = H + q * big.at + o * flank.off;
          return [
            [m - flank.half, big.from],
            [m + flank.half, big.from],
            [m + flank.half, big.spring],
            [m - flank.half, big.spring],
          ];
        }),
      ),
      holes = [...rounds, ...flat];
    panel(d, w, ring, detail ? holes : [], 0, METAL, CREAM);
    for (const o of holes) {
      pane(d, w, o, detail ? -0.2 : 0.03, "pane:1", SASH);
      if (!detail) continue;
      reveal(d, w, o, 0, 0.2, "plaster", TRIM);
      const us = o.map((p) => p[0]),
        zs = o.map((p) => p[1]),
        u0 = Math.min(...us),
        u1 = Math.max(...us),
        z0 = Math.min(...zs),
        z1 = Math.max(...zs),
        n = Math.round((u1 - u0) / 0.85),
        head = (u) =>
          o.length > 4
            ? z1 - (u1 - u0) / 2 + Math.sqrt(Math.max(0, ((u1 - u0) / 2) ** 2 - (u - (u0 + u1) / 2) ** 2))
            : z1;
      for (const k of range(n - 1)) {
        const u = u0 + ((k + 1) * (u1 - u0)) / n;
        d.plate(w, u - 0.03, u + 0.03, z0, head(u), -0.16, "plaster", SASH);
      }
      for (let z = z0 + 0.85; z < z1 - 0.3; z += 0.85) {
        const r = (u1 - u0) / 2,
          over = Math.max(0, z - (z1 - r)),
          x = o.length > 4 ? Math.sqrt(Math.max(0, r * r - over * over)) : r;
        d.plate(w, (u0 + u1) / 2 - x, (u0 + u1) / 2 + x, z - 0.03, z + 0.03, -0.16, "plaster", SASH);
      }
    }
    for (const [u0, u1] of [
      [0.4, H - 5.3],
      [H + 5.3, 2 * H - 0.4],
    ])
      moulding(d, w, u0, u1, SILL - 0.28, SILL, 0.14);
    if (detail)
      for (const q of [-1, 1])
        for (const a of [big, high])
          hood(
            d,
            w,
            { u0: H + q * a.at - a.half, u1: H + q * a.at + a.half, z1: a.spring + a.half, rise: a.half },
            { wide: 0.28, out: 0.12, look: "plaster", tone: TRIM },
            true,
          );
    d.plate(w, 0, 2 * H, -1, 0.5, 0.08, "concrete", FOOT);
    const edge = [
      ...half2.map(([v, z]) => [v, z]),
      ...half2
        .slice(0, -1)
        .reverse()
        .map(([v, z]) => [-v, z]),
    ];
    for (let k = 1; k < edge.length; k += 1)
      if (detail || k % 2) {
        const [a, b] = [edge[detail ? k - 1 : Math.max(0, k - 1)], edge[detail ? k : Math.min(edge.length - 1, k + 1)]];
        d.s.bar(
          d.place([e * (L + 0.12), a[0], a[1] - 0.12]),
          d.place([e * (L + 0.12), b[0], b[1] - 0.12]),
          0.5,
          "plaster",
          d.way([e, 0]),
          0.5,
          TRIM,
        );
      }
  }
};
/** The great octagon on the ridge: a drum, a dome of eight sides with ribs, and an open lantern. */
const dome = (d, detail) => {
  const profile = [
      [7.7, 19.6],
      [7.7, 22.9],
      [8.05, 23.05],
      [8.05, 23.4],
      [7.45, 23.5],
      [7.3, 25.1],
      [6.75, 26.9],
      [5.8, 28.6],
      [4.5, 30.1],
      [3, 31.2],
      [1.9, 31.7],
    ],
    kept = profile.filter((_, k) => detail || ![2, 4, 6, 8].includes(k));
  d.turned([0, 0], kept.slice(0, detail ? 4 : 2), 8, "plaster", CREAM, false);
  d.turned([0, 0], kept.slice(detail ? 3 : 1), 8, "metal", SILVER, false);
  if (detail) {
    d.turned(
      [0, 0],
      [
        [7.78, 22.3],
        [8.0, 22.5],
        [8.0, 22.9],
      ],
      8,
      "plaster",
      TRIM,
      false,
    );
    for (const k of range(8)) {
      const t = (k * Math.PI) / 4,
        at = ([r, z]) => d.place([Math.cos(t) * (r + 0.02), Math.sin(t) * (r + 0.02), z + 0.03]),
        rib = profile.slice(4);
      for (let q = 1; q < rib.length; q += 1)
        d.s.bar(at(rib[q - 1]), at(rib[q]), 0.2, "plaster", [0, 0, 1], 0.12, TRIM);
    }
  }
  cupola(d, [0, 0, 1.55, 8], 31.3, detail, [TRIM, SILVER]);
};
/** A square tower with a small gable on each side, an open bell house and a silver cap. */
const tower = (d, [u, v], half, top, detail) => {
  const ring = box(u - half, u + half, v - half, v + half),
    sides = sidesOf(ring);
  for (const w of sides) {
    d.plate(w, 0, w.long, -1, top, 0, METAL, CREAM);
    if (!detail) continue;
    for (const e of [0.21, w.long - 0.21]) moulding(d, w, e - 0.21, e + 0.21, 0, top - 1.5, 0.1);
    const at = spot(w),
      m = w.long / 2;
    d.face(
      [at(-0.28, 0.3, top - 1.05), at(w.long + 0.28, 0.3, top - 1.05), at(m, 0.3, top - 0.2)],
      w.n,
      "plaster",
      TRIM,
    );
    for (const [p, q] of [
      [-0.28, m],
      [m, w.long + 0.28],
    ]) {
      const z = p < 0 ? [top - 1.05, top - 0.2] : [top - 0.2, top - 1.05];
      d.face(
        [at(p, 0.3, z[0]), at(q, 0.3, z[1]), at(q, 0, z[1]), at(p, 0, z[0])],
        [w.way[0] * (p < 0 ? -0.6 : 0.6), w.way[1] * (p < 0 ? -0.6 : 0.6), 0.8],
        "metal",
        SILVER,
      );
    }
  }
  d.belt(ring, SILL - 0.28, SILL, 0.14, "plaster", TRIM);
  d.belt(ring, top - 1.4, top - 1.05, 0.3, "plaster", TRIM);
  d.belt(ring, top - 0.2, top, 0.16, "plaster", TRIM);
  d.lid(ring, top, "metal", SILVER);
  cupola(d, [u, v, half * 0.92, 4], top - 0.2, detail, [TRIM, SILVER]);
};
/** A front of one of the long sides: three bays between flat pillars, the door with a round window over it, an attic with the name, a gable, and a roof that runs back into the great one. */
const porch = (d, { w, deep, wide, door, side: name }, detail) => {
  const m = w.long / 2,
    top = 8.6,
    attic = 11.3,
    peak = 16.3,
    slope = 4.7,
    at = spot(w),
    s = name === "south" ? -1 : 1,
    bays = [-5.15, 5.15];
  pierced(
    d,
    w,
    {
      from: -1,
      to: attic,
      skins: SKINS(99),
      holes: [
        hole(m, door.half, 0, door.high, 0, { look: "boards", tone: LEAF, grid: [1, 1], deep: 0.9 }),
        hole(m, 2.05, 4.3, 7.45, 2.05, { grid: [5, 2] }),
        ...bays.map((u) => hole(m + u, 1.35, SILL, 7.1, 1.35, { grid: [4, 3] })),
      ],
    },
    detail,
  );
  if (detail) {
    for (const u of bays)
      hood(
        d,
        w,
        { u0: m + u - 1.35, u1: m + u + 1.35, z1: 7.1, rise: 1.35 },
        { wide: 0.28, out: 0.12, look: "plaster", tone: TRIM },
        true,
      );
    hood(
      d,
      w,
      { u0: m - 2.05, u1: m + 2.05, z1: 7.45, rise: 2.05 },
      { wide: 0.32, out: 0.14, look: "plaster", tone: TRIM },
      true,
    );
    for (const e of [-1, 1])
      moulding(d, w, m + e * (door.half + 0.14) - 0.14, m + e * (door.half + 0.14) + 0.14, 0, door.high + 0.28, 0.12);
    moulding(d, w, m - door.half, m + door.half, door.high, door.high + 0.28, 0.12);
    for (const u of bays) moulding(d, w, m + u - 1.7, m + u + 1.7, SILL - 0.28, SILL, 0.14);
  }
  for (const u of [-3.05, 3.05, -7.05, 7.05]) pilaster(d, w, m + u, top - 0.5, detail);
  moulding(d, w, 0, w.long, top - 0.5, top - 0.15, 0.2);
  moulding(d, w, 0, w.long, top - 0.15, top + 0.15, 0.45);
  for (const u of [-3.05, 3.05]) moulding(d, w, m + u - 0.25, m + u + 0.25, top + 0.15, attic, 0.12);
  moulding(d, w, 0, w.long, attic - 0.3, attic, 0.32);
  const head = [
    [m - slope, attic],
    [m + slope, attic],
    [m, peak],
  ];
  panel(d, w, head, [], 0, METAL, CREAM);
  for (const e of [-1, 1])
    d.s.bar(
      d.place(at(m + e * (slope + 0.3), 0.1, attic)),
      d.place(at(m, 0.1, peak + 0.15)),
      0.6,
      "plaster",
      d.way(w.n),
      0.36,
      TRIM,
    );
  if (detail)
    d.face(
      range(16).map((k) => at(m + Math.cos((k * Math.PI) / 8) * 0.85, 0.06, 13.1 + Math.sin((k * Math.PI) / 8) * 0.85)),
      w.n,
      "plaster",
      TRIM,
    );
  /* the sides of the front, and its roofs back to the great one */
  const v0 = s * (H + deep),
    back = s * 7.2;
  for (const e of [-1, 1]) {
    const cheek = s * e < 0 ? side([e * wide, s * H], [e * wide, v0]) : side([e * wide, v0], [e * wide, s * H]);
    pierced(d, cheek, { from: -1, to: attic, skins: SKINS(99) }, detail);
    d.plate(cheek, s * e < 0 ? -7 : cheek.long, s * e < 0 ? 0 : cheek.long + 7, EAVES, attic, 0, METAL, CREAM);
    moulding(d, cheek, 0, cheek.long, top - 0.15, top + 0.15, 0.45);
    d.face(
      [
        [0, v0, peak],
        [e * slope, v0, attic - 0.05],
        [e * slope, back, attic - 0.05],
        [0, back, peak],
      ],
      [e * 0.73, 0, 0.68],
      "metal",
      SILVER,
      [
        [0, 0, 7, -7],
        [0, 7, 7, -7],
        [17, 7, 7, -7],
        [17, 0, 7, -7],
      ],
    );
    d.face(
      [
        [e * slope, v0, attic - 0.05],
        [e * wide, v0, attic - 0.05],
        [e * wide, s * 15, attic - 0.05],
        [e * slope, s * 15, attic - 0.05],
      ],
      [0, 0, 1],
      "flat",
      SILVER,
    );
    tower(d, [e * (wide - 1.2), v0 - s * 1.2], 1.32, 11.9, detail);
  }
  if (detail)
    for (const [text, up] of [
      ["ABERDEEN PAVILION", 10.1],
      ["PAVILLON ABERDEEN", 9.4],
    ])
      letters(
        d.s,
        {
          at: d.place(at(m, 0.02, 0)).slice(0, 2),
          face: place.turn + (s < 0 ? -90 : 90),
          from: up,
          tone: INK,
          look: "plaster",
          out: 0.05,
        },
        word(text, 0.36),
        false,
      );
};
/** A front at an end of the hall: the door with a round window over it, a second storey and a gable. */
const portal = (d, { w, deep, door }, detail) => {
  const m = w.long / 2,
    top = 8.2,
    high = 13.2,
    peak = 15.4,
    half = 3.3,
    at = spot(w);
  pierced(
    d,
    w,
    {
      from: -1,
      to: top,
      skins: SKINS(99),
      holes: [
        hole(m, door.half, 0, door.high, 0, { look: "boards", tone: LEAF, grid: [1, 1], deep: 0.9 }),
        hole(m, 1.7, 4.1, 6.9, 1.7, { grid: [4, 2] }),
        ...[-3.5, 3.5].map((u) => hole(m + u, 0.62, SILL, 6.5, 0.62, { grid: [2, 3] })),
      ],
    },
    detail,
  );
  if (detail) {
    hood(
      d,
      w,
      { u0: m - 1.7, u1: m + 1.7, z1: 6.9, rise: 1.7 },
      { wide: 0.3, out: 0.14, look: "plaster", tone: TRIM },
      true,
    );
    for (const e of [-1, 1])
      moulding(d, w, m + e * (door.half + 0.14) - 0.14, m + e * (door.half + 0.14) + 0.14, 0, door.high + 0.28, 0.12);
    moulding(d, w, m - door.half, m + door.half, door.high, door.high + 0.28, 0.12);
  }
  for (const u of [-4.75, -2.45, 2.45, 4.75]) pilaster(d, w, m + u, top - 0.5, detail, 0.45);
  moulding(d, w, 0, w.long, top - 0.5, top - 0.15, 0.18);
  moulding(d, w, 0, w.long, top - 0.15, top + 0.12, 0.4);
  const inner = { ...w, a: at(0, -deep * 0.35, 0).slice(0, 2) };
  d.block(inner, m - half, m + half, top, high, -deep, 0, METAL, CREAM);
  for (const u of [-half + 0.25, half - 0.25]) moulding(d, inner, m + u - 0.25, m + u + 0.25, top + 0.12, high, 0.12);
  moulding(d, inner, m - half - 0.1, m + half + 0.1, high - 0.3, high, 0.3);
  panel(
    d,
    inner,
    [
      [m - half, high],
      [m + half, high],
      [m, peak],
    ],
    [],
    0,
    METAL,
    CREAM,
  );
  const on = spot(inner);
  for (const e of [-1, 1]) {
    d.s.bar(
      d.place(on(m + e * (half + 0.3), 0.08, high)),
      d.place(on(m, 0.08, peak + 0.12)),
      0.5,
      "plaster",
      d.way(w.n),
      0.3,
      TRIM,
    );
    d.face(
      [on(m + e * half, 0, high), on(m, 0, peak), on(m, -deep, peak), on(m + e * half, -deep, high)],
      [w.way[0] * e * 0.55, w.way[1] * e * 0.55, 0.83],
      "metal",
      SILVER,
    );
    const c =
      e < 0
        ? side(at(0, -deep, 0).slice(0, 2), at(0, 0, 0).slice(0, 2))
        : side(at(w.long, 0, 0).slice(0, 2), at(w.long, -deep, 0).slice(0, 2));
    d.plate(c, 0, c.long, -1, top, 0, METAL, CREAM);
  }
  d.face(
    [at(0, 0, top + 0.05), at(w.long, 0, top + 0.05), at(w.long, -deep, top + 0.05), at(0, -deep, top + 0.05)],
    [0, 0, 1],
    "metal",
    SILVER,
  );
};
export const aberdeen = (s, _x, _y, detail) => {
  const d = { ...pen(s, FRAME), s };
  hall(d, detail);
  dome(d, detail);
  for (const f of FRONTS) (f.long ? porch : portal)(d, f, detail);
  for (const u of [-1, 1]) for (const v of [-1, 1]) tower(d, [u * (L - 0.75), v * (H - 0.75)], 1.3, 10.4, detail);
};
