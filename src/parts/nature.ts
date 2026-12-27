// @ts-nocheck
/** The Canadian Museum of Nature: a long castle of 1911 with a tower on every corner and a round back, and the glass lantern of 2010 over its door, that one looks into from the street. nature.json says where each measure is from. */
import place from "./nature.json" with { type: "json" };
import { frameOf, pen, sidesOf } from "./classic.ts";
import { hood, pierced, spot } from "./walls.ts";

const FRAME = frameOf(place.turn, place.middle),
  STONE = [0.385, 0.34, 0.265],
  TRIM = [0.27, 0.245, 0.185],
  FOOT = [0.24, 0.215, 0.17],
  SASH = [0.05, 0.05, 0.05],
  LEAF = [0.13, 0.075, 0.045],
  WHITE = [0.7, 0.7, 0.67],
  SLATE = [0.13, 0.135, 0.14],
  /** What shines behind the glass at night. */ LIT = "welcome-light",
  LAMP = [0.56, 0.5, 0.41],
  WALL = [0.32, 0.27, 0.2],
  FLOOR = place.floor;
const range = (n) => Array.from({ length: n }, (_, k) => k),
  side = (a, b) => sidesOf([a, b])[0],
  box = ([u0, v0, u1, v1]) => [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ],
  ringOf = (list) =>
    list.reduce((n, p, k) => {
      const q = list[(k + 1) % list.length];
      return n + p[0] * q[1] - q[0] * p[1];
    }, 0) > 0
      ? list
      : [...list].reverse();
const SKINS = [
  [1.7, "masonry:0", FOOT, 0.14],
  [99, "masonry:0", STONE],
];
const cut = (d, w, u0, u1, z0, z1, out, tone = TRIM, more = {}) =>
  d.block(w, u0, u1, z0, z1, 0, out, "masonry:3", tone, { top: out > 0.12, ...more });
/** Notches along the top of a wall: a stone, a gap, a stone. */
const notches = (d, w, top, detail) => {
  if (!detail) {
    d.plate(w, 0, w.long, top - 0.9, top - 0.35, 0.1, "masonry:0", STONE);
    return;
  }
  const n = Math.max(1, Math.round((w.long - 1.3) / 2.5)),
    step = n > 1 ? (w.long - 1.3) / (n - 1) : 0;
  for (const k of range(n)) {
    const u = n > 1 ? 0.65 + step * k : w.long / 2;
    d.block(w, u - 0.65, u + 0.65, top - 0.95, top, -0.4, 0.12, "masonry:0", STONE, { top: true });
    d.block(w, u - 0.72, u + 0.72, top, top + 0.12, -0.46, 0.18, "masonry:3", TRIM, { top: true });
  }
};
/** A wall of the castle: a battered foot, four rows of windows with stone bars, panels between them, bands and buttresses. */
const wall = (
  d,
  w,
  bays,
  top,
  detail,
  { end = 1.2, notch = true, half = 1.0, buttress = true, rows = place.rows } = {},
) => {
  const each = (w.long - end * 2) / Math.max(1, bays),
    mids = range(bays).map((k) => end + each * (k + 0.5)),
    wide = Math.min(half, each * 0.32);
  pierced(
    d,
    w,
    {
      from: -3,
      to: top - 0.95,
      skins: SKINS,
      deep: 0.34,
      holes: rows.flatMap(([z0, z1], r) =>
        mids.map((u) => {
          const e = r === 3 ? wide * 1.18 : wide;
          return {
            u0: u - e,
            u1: u + e,
            z0,
            z1,
            look: "pane:1",
            tone: SASH,
            sash: TRIM,
            bar: 0.15,
            grid: [r === 3 ? 3 : 2, r === 3 ? 1 : 2],
          };
        }),
      ),
    },
    detail,
  );
  if (notch) notches(d, w, top, detail);
  for (const [k, z] of place.bands.entries())
    if (z < top && (detail || k === 4)) cut(d, w, 0, w.long, z - 0.22, z, k ? 0.16 : 0.2);
  if (!detail) return;
  for (const u of mids)
    for (const [r, [z0, z1]] of rows.entries()) {
      const e = (r === 3 ? wide * 1.18 : wide) + 0.18;
      cut(d, w, u - e, u + e, z1 + 0.02, z1 + 0.3, 0.13);
      if (r)
        cut(
          d,
          w,
          u - e,
          u + e,
          place.bands[r] + 0.35,
          z0 - 0.02,
          0.07,
          STONE.map((v) => v * 1.12),
          { top: false },
        );
    }
  if (buttress)
    for (const k of range(bays + 1)) {
      const u = end + each * k;
      if (u < 0.9 || u > w.long - 0.9) continue;
      for (const [z0, z1, out, e] of [
        [0, 8, 0.62, 0.55],
        [8, 20.6, 0.42, 0.48],
        [20.6, 26.4, 0.24, 0.42],
      ])
        d.block(w, u - e, u + e, z0 - (z0 ? 0 : 3), z1, 0, out, "masonry:0", z0 ? STONE : FOOT, { top: true });
    }
};
/** A tower of eight sides on a corner of a wing. `inside` says which of its sides the wing hides. */
const tower = (d, [u, v], inside, detail) => {
  const { half, top } = place.tower,
    at = (r) =>
      range(8).map((k) => {
        const t = ((22.5 + 45 * k) * Math.PI) / 180,
          q = r / Math.cos(Math.PI / 8);
        return [u + Math.cos(t) * q, v + Math.sin(t) * q];
      }),
    low = at(half),
    high = at(half + 0.32);
  for (const w of sidesOf(low)) {
    const m = [(w.a[0] + w.b[0]) / 2 + w.n[0] * 0.4, (w.a[1] + w.b[1]) / 2 + w.n[1] * 0.4];
    if (inside(m)) {
      d.plate(w, 0, w.long, 26, 28.4, 0, "masonry:0", STONE);
      continue;
    }
    wall(d, w, 1, 29.4, detail, { end: 0.35, notch: false, half: 0.52, buttress: false });
  }
  for (const w of sidesOf(high)) {
    d.plate(w, 0, w.long, 28.2, top - 1, 0, "masonry:0", STONE);
    if (detail) {
      d.block(w, w.long / 2 - 0.62, w.long / 2 + 0.62, top - 1, top, -0.4, 0.05, "masonry:0", STONE, { top: true });
      d.plate(w, w.long / 2 - 0.32, w.long / 2 + 0.32, 29.6, 31.2, 0.03, "pane:1", SASH, true);
    }
  }
  d.belt(high, 28.0, 28.4, 0.12, "masonry:3", TRIM);
  if (detail) d.belt(high, top - 1.35, top - 1.1, 0.12, "masonry:3", TRIM);
  d.lid(high, top - 1, "flat", SLATE);
};
/** The two ends: a wing with a tower on its outer corners, a flat roof and two chimneys. */
const wings = (d, detail) => {
  for (const { ring, top, sides } of place.wings) {
    const all = sidesOf(ringOf(ring)),
      out = Math.sign(ring[1][0]) * (Math.abs(ring[0][0]) > 50 ? 1 : 1),
      inner = out < 0 ? place.hidden.west : place.hidden.east,
      within = ([u, v]) =>
        u > Math.min(...ring.map((p) => p[0])) &&
        u < Math.max(...ring.map((p) => p[0])) &&
        v > Math.min(...ring.map((p) => p[1])) &&
        v < Math.max(...ring.map((p) => p[1]));
    for (const [k, w] of all.entries()) {
      const across = Math.abs(w.way[0]) > 0.5,
        joined = !across && Math.abs((w.a[0] + w.b[0]) / 2) < 45,
        bays = sides[k][1];
      if (across) {
        wall(d, w, bays, top, detail, { end: 1.6 });
        continue;
      }
      if (!joined) {
        wall(d, w, bays, top, detail, { end: 3 });
        continue;
      }
      const parts =
        w.way[1] > 0
          ? [
              [w.a[1], inner[0]],
              [inner[1], w.b[1]],
            ]
          : [
              [w.a[1], inner[1]],
              [inner[0], w.b[1]],
            ];
      for (const [v0, v1] of parts) wall(d, side([w.a[0], v0], [w.b[0], v1]), 2, top, detail, { end: 0.8 });
      d.plate(w, 0, w.long, 27, top - 0.95, 0, "masonry:0", STONE);
      notches(d, w, top, detail);
    }
    d.lid(ringOf(ring), top - 1.1, "flat", SLATE);
    for (const c of place.towers) if (Math.sign(c[0]) === Math.sign(ring[0][0])) tower(d, c, within, detail);
    if (detail)
      for (const v of [-8, -5.6]) {
        d.turned(
          [Math.sign(ring[0][0]) * 50, v],
          [
            [0.75, top - 1.1],
            [0.75, 32.2],
            [0.95, 32.4],
            [0.95, 33.1],
            [0.6, 33.2],
          ],
          8,
          "masonry:3",
          TRIM,
          false,
        );
      }
  }
};
/** The long walls between them, and the dark roofs that climb to a ridge behind the notches. */
const arms = (d, detail) => {
  const { top, ridge } = place.arm;
  for (const { from, to, bays } of place.arms) {
    const w = side(from, to);
    wall(d, w, bays, top, detail);
  }
  for (const [u0, u1, front, back] of [
    [-40.7, -8.5, 11.1, -5.7],
    [8.6, 40.7, 10.4, -5.9],
  ]) {
    const m = (front + back) / 2,
      foot = top - 1.1,
      run = Math.hypot(front - m - 1.2, ridge - foot);
    for (const [v, e] of [
      [front - 1.2, 1],
      [back + 1.2, -1],
    ]) {
      d.face(
        [
          [u0, v, foot],
          [u1, v, foot],
          [u1, m + e * 2.4, ridge],
          [u0, m + e * 2.4, ridge],
        ],
        [0, e * (ridge - foot), Math.abs(v - m) - 2.4],
        "slate",
        SLATE,
        [
          [0, 0, u1 - u0, -run],
          [u1 - u0, 0, u1 - u0, -run],
          [u1 - u0, run, u1 - u0, -run],
          [0, run, u1 - u0, -run],
        ],
      );
      d.face(
        [
          [u0, v, foot],
          [u1, v, foot],
          [u1, v + e * 1.2, foot],
          [u0, v + e * 1.2, foot],
        ],
        [0, 0, 1],
        "flat",
        SLATE,
      );
    }
    d.face(
      [
        [u0, m - 2.4, ridge],
        [u1, m - 2.4, ridge],
        [u1, m + 2.4, ridge],
        [u0, m + 2.4, ridge],
      ],
      [0, 0, 1],
      "flat",
      SLATE,
    );
  }
  const behind = side([8.8, 10.4], [-9.5, 11.02]);
  d.plate(behind, 0, behind.long, 12, top, 0, "masonry:0", STONE);
  for (const { box: b, from, to } of place.roofs) {
    const ring = box(b);
    for (const w of sidesOf(ring)) {
      d.plate(w, 0, w.long, from, to - 0.5, 0, "metal", SLATE);
      if (detail) d.block(w, 0, w.long, to - 0.5, to, 0, 0.3, "metal", TRIM, { under: true });
    }
    d.lid(ring, to, "flat", SLATE);
  }
};
/** The round back with a small tower on each side of it. */
const rotunda = (d, detail) => {
  const { ring, top } = place.round,
    all = sidesOf(ring).slice(0, -1);
  for (const [k, w] of all.entries())
    wall(d, w, k === 0 || k === all.length - 1 ? 2 : 1, top, detail, {
      end: k === 0 || k === all.length - 1 ? 1.6 : 0.4,
      half: 0.95,
      buttress: false,
    });
  if (detail)
    for (const w of all)
      for (const k of range(Math.round(w.long / 0.9))) {
        const u = 0.45 + k * 0.9;
        if (u < w.long - 0.2) d.block(w, u - 0.16, u + 0.16, 28, 28.5, 0, 0.3, "masonry:3", TRIM, { under: true });
      }
  d.belt(ring, 28.5, 28.8, 0.32, "masonry:3", TRIM, (k) => k < all.length);
  d.lid(ring, top - 1.1, "flat", SLATE);
  for (const p of place.posts)
    d.turned(
      p,
      [
        [1.25, -3],
        [1.25, 27.6],
        [1.5, 28.2],
        [1.5, 30.4],
        [1.7, 30.6],
        [1.7, 31.4],
        [0.9, 32.4],
        [0.2, 33.2],
      ],
      detail ? 10 : 6,
      "masonry:0",
      STONE,
      false,
    );
};
const porches = (d, detail) => {
  for (const { ring, top } of place.porches) {
    const all = sidesOf(ringOf(ring));
    for (const w of all) {
      const far = Math.abs((w.a[0] + w.b[0]) / 2);
      if (far < 58) continue;
      const across = Math.abs(w.way[0]) > 0.5,
        m = w.long / 2;
      pierced(
        d,
        w,
        {
          from: -3,
          to: top - 0.9,
          skins: SKINS,
          holes: across
            ? [
                {
                  u0: m - 1.2,
                  u1: m + 1.2,
                  z0: 2.4,
                  z1: 5.2,
                  look: "pane:1",
                  tone: SASH,
                  sash: TRIM,
                  bar: 0.15,
                  grid: [3, 2],
                },
              ]
            : [
                {
                  u0: m - 1.1,
                  u1: m + 1.1,
                  z0: 0.6,
                  z1: 4.4,
                  rise: 1.1,
                  look: "boards",
                  tone: LEAF,
                  grid: [1, 1],
                  deep: 0.7,
                },
              ],
        },
        detail,
      );
      if (detail && !across)
        hood(
          d,
          w,
          { u0: m - 1.1, u1: m + 1.1, z1: 4.4, rise: 1.1 },
          { wide: 0.35, out: 0.16, look: "masonry:3", tone: TRIM },
          true,
        );
      cut(d, w, 0, w.long, 6.4, 6.65, 0.14);
      notches(d, w, top, detail);
    }
    d.lid(ringOf(ring), top - 1, "flat", SLATE);
  }
};
/** The block of stone before the house: three doors under one row of slim windows, heavy piers on its corners. */
const entrance = (d, detail) => {
  const { ring, top, doors, corners } = place.entrance,
    slim = (u) => ({
      u0: u - 0.48,
      u1: u + 0.48,
      z0: 7.3 + FLOOR,
      z1: 11.2 + FLOOR,
      rise: 0.48,
      look: "pane:1",
      tone: SASH,
      sash: TRIM,
      bar: 0.07,
      grid: [1, 3],
      deep: 0.36,
    });
  for (const w of sidesOf(ringOf(ring))) {
    const front = w.n[1] > 0.9;
    if (w.n[1] < -0.9) continue;
    const on = (u, v) => (u - w.a[0]) * w.way[0] + (v - w.a[1]) * w.way[1];
    const holes = front
      ? [
          ...doors.flatMap(([u, half, high]) => {
            const m = on(u, 27);
            return [
              {
                u0: m - half,
                u1: m + half,
                z0: FLOOR,
                z1: FLOOR + high,
                look: "boards",
                tone: LEAF,
                grid: [1, 1],
                deep: 0.9,
              },
              {
                u0: m - half,
                u1: m + half,
                z0: FLOOR + high + 0.3,
                z1: FLOOR + high + 0.9 + half,
                rise: half,
                look: "pane:1",
                tone: SASH,
                sash: TRIM,
                bar: 0.12,
                grid: [half > 1 ? 4 : 3, 1],
                deep: 0.36,
              },
            ];
          }),
          ...range(7).map((k) => slim(on(0.3 + (k - 3) * 1.45, 27))),
        ]
      : [22.6, 21, 16.3, 14.7].map((v) => slim(on(w.a[0], v)));
    pierced(d, w, { from: -3, to: top, skins: SKINS, deep: 0.34, holes }, detail);
    for (const [z0, z1, out] of [
      [6.55, 6.85, 0.2],
      [12.1, 12.35, 0.14],
      [top - 0.35, top, 0.3],
    ])
      cut(d, w, 0, w.long, z0, z1, out);
    if (!detail) continue;
    if (front)
      for (const [u, half, high] of doors) {
        const m = on(u, 27),
          z = FLOOR + high + 0.9 + half;
        for (const [wide, out, tone] of [
          [0.3, 0.2, TRIM],
          [0.56, 0.1, STONE],
        ])
          hood(
            d,
            w,
            { u0: m - half - 0.05, u1: m + half + 0.05, z1: z + 0.05, rise: half + 0.05 },
            { wide, out, look: "masonry:3", tone },
            true,
          );
        for (const e of [-1, 1]) {
          cut(
            d,
            w,
            Math.min(m + e * (half + 0.02), m + e * (half + 0.34)),
            Math.max(m + e * (half + 0.02), m + e * (half + 0.34)),
            0,
            z - half,
            0.2,
          );
          cut(
            d,
            w,
            Math.min(m + e * (half + 0.34), m + e * (half + 0.6)),
            Math.max(m + e * (half + 0.34), m + e * (half + 0.6)),
            0,
            z - half,
            0.1,
            STONE,
          );
        }
      }
    const row = holes.filter((h) => h.u1 - h.u0 < 1);
    for (const h of row) cut(d, w, h.u0 - 0.14, h.u1 + 0.14, h.z0 - 0.2, h.z0, 0.14);
  }
  for (const [u, v] of corners)
    for (const [half, z0, z1, tone] of [
      [1.75, -3, 6.7, FOOT],
      [1.5, 6.7, 12.6, STONE],
      [1.15, 12.6, 15.4, STONE],
    ]) {
      const b = box([u - half, v - half, u + half, v + half]);
      for (const w of sidesOf(b)) {
        d.plate(w, 0, w.long, z0, z1, 0, "masonry:0", tone);
        if (detail) d.plate(w, w.long * 0.3, w.long * 0.7, Math.max(z0, 0.6) + 0.8, z1 - 0.9, 0.05, "masonry:3", TRIM);
      }
      d.lid(b, z1, "masonry:3", TRIM);
      if (detail) d.belt(b, z1 - 0.25, z1, 0.12, "masonry:3", TRIM);
      if (z1 > 15)
        for (const w of sidesOf(b))
          d.face(
            [
              [...w.a, z1],
              [...w.b, z1],
              [u, v, z1 + 1.6],
            ],
            [w.n[0], w.n[1], 0.7],
            "masonry:3",
            TRIM,
          );
    }
};
/** What one sees through the glass: the old wall behind, white columns, and the stair that goes out and in like a butterfly. The same places as in halls/nature.json. */
const within = (d, detail) => {
  const own = (x, y) => [0.3 - x, 27 - y],
    lay = (x0, y0, x1, y1, z0, z1, along) => {
      const p = [own(x0, y0), own(x1, y0), own(x1, y1), own(x0, y1)],
        up = along ? [z0, z1, z1, z0] : [z0, z0, z1, z1];
      for (const [low, n] of [
        [0, 1],
        [-0.28, -1],
      ])
        d.face(
          p.map((q, k) => [...q, up[k] + low]),
          [0, 0, n],
          LIT,
          LAMP,
        );
    };
  const back = side(own(7.3, 15.95), own(-7.3, 15.95)),
    other = { ...back, a: back.b, b: back.a, way: back.way.map((v) => -v), n: back.n.map((v) => -v) };
  const face = [back, other].find((w) => w.n[1] > 0);
  d.plate(face, 0, face.long, 13, 27, 0.02, LIT, WALL);
  d.plate(face, face.long / 2 - 3.1, face.long / 2 + 3.1, 12.9, 21.6, 0.06, "pane:1", TRIM, true);
  for (const e of [-1, 1]) {
    for (const [x, y] of [
      [6.5, 2.4],
      [6.5, 3.2],
      [3.4, 11.2],
      [3.4, 12],
    ])
      d.turned(
        own(e * x, y),
        [
          [0.24, 13],
          [0.24, 35.4],
        ],
        detail ? 8 : 4,
        LIT,
        LAMP,
      );
    for (const z of [5.8, 11.6].map((v) => v + FLOOR)) {
      lay(e * 1.5, 6.4, e * 6.1, 8.2, z + 2.9, z, true);
      lay(e * 1.5, 8.3, e * 6.1, 10.1, z + 2.9, z + 5.8, true);
    }
    for (const z of [11.6, 17.4]) lay(e * 6.1, 6.4, e * 7.2, 12.6, z + FLOOR, z + FLOOR, true);
  }
  for (const z of [8.7, 14.5]) lay(-1.5, 6.4, 1.5, 10.1, z + FLOOR, z + FLOOR, true);
  lay(-7.2, 12.6, 7.2, 15.9, 11.6 + FLOOR, 11.6 + FLOOR, true);
  lay(-7.2, 12.6, 7.2, 15.9, 17.4 + FLOOR, 17.4 + FLOOR, true);
};
/** Clear glass from the stone block up to a white roof, with slim fins. */
const lantern = (d, detail) => {
  const { ring, from, to, roof } = place.lantern,
    own = ringOf(ring),
    high = to - from;
  for (const w of sidesOf(own)) {
    if (w.n[1] < -0.9) {
      d.plate(side(w.b, w.a), 0, w.long, 27, to, 0.01, LIT, LAMP);
      continue;
    }
    const at = spot(w),
      n = d.way([...w.n, 0]);
    d.s.put(
      "glass",
      [at(0, 0, from), at(w.long, 0, from), at(w.long, 0, to), at(0, 0, to)].map(d.place),
      n,
      [
        [0, 0, w.long, high],
        [w.long, 0, w.long, high],
        [w.long, high, w.long, high],
        [0, high, w.long, high],
      ],
      3,
    );
    const fins = detail ? 8 : 4,
      rows = detail ? 9 : 4;
    for (const k of range(fins + 1))
      d.block(
        w,
        (w.long * k) / fins - 0.04,
        (w.long * k) / fins + 0.04,
        from,
        to,
        -0.05,
        detail ? 0.24 : 0.05,
        "metal",
        WHITE,
        { sides: detail },
      );
    for (const k of range(rows + 1))
      d.block(
        w,
        0,
        w.long,
        from + (high * k) / rows - 0.03,
        from + (high * k) / rows + 0.03,
        -0.03,
        0.04,
        "metal",
        TRIM,
        { sides: false, top: detail },
      );
  }
  d.lid(ringOf(place.entrance.ring), from, "concrete", TRIM);
  d.belt(own, to, roof, 0.75, "plaster", WHITE);
  d.lid(
    sidesOf(own).map((w, k, all) => {
      const p = all[(k + 3) % 4];
      return [w.a[0] + (w.n[0] + p.n[0]) * 0.75, w.a[1] + (w.n[1] + p.n[1]) * 0.75];
    }),
    roof,
    "plaster",
    WHITE,
  );
  d.face(
    [...own].map((p) => [...p, to]),
    [0, 0, -1],
    LIT,
    LAMP,
  );
  within(d, detail);
};
export const nature = (s, _x, _y, detail) => {
  const d = { ...pen(s, FRAME), s };
  for (const part of [wings, arms, rotunda, porches, entrance]) part(d, detail);
};
export const queens = (s, _x, _y, detail) => lantern({ ...pen(s, FRAME), s }, detail);
