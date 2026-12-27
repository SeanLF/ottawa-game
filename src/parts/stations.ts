// @ts-nocheck
/**
 * Street doors of the three stations of Line 1 below the middle of the city: glazed doors in a pale frame, a dark board with the name, a glass canopy and the red ring that says O-Train. They stand in front of the wall that is there already.
 * Places: OpenStreetMap contributors (ODbL), each named by its node; shapes after photos of the William Street door by zzptichka and of Parliament by rps333 (Fotoshi, CC BY 4.0). Widths are estimates.
 */
import { penOf } from "./bands.ts";
import { letters } from "./extras.ts";
import { word } from "./word.ts";

const BOARD = [0.022, 0.028, 0.042],
  FRAME = [0.5, 0.51, 0.52],
  RED = [0.6, 0.012, 0.022],
  WHITE = [0.8, 0.8, 0.78],
  STEEL = [0.3, 0.31, 0.32];
/** a and b: ends of the wall, with the street on the right hand from a to b. along: metres from a to the middle of the doors. high: the wall behind. */
const DOORS = [
  {
    node: 6761628251,
    name: "Rideau",
    file: "william",
    a: [426.0, 684.9],
    b: [443.2, 657.8],
    along: 26.9,
    wide: 8.4,
    leaves: 3,
    z: 63.25,
    high: 11.7,
  },
  {
    node: 14349593025,
    name: "Rideau",
    file: "rideau",
    a: [421.4, 612.3],
    b: [372.7, 582.6],
    along: 43.6,
    wide: 5.6,
    leaves: 2,
    z: 63.62,
    high: 14.2,
  },
  {
    node: 6887191362,
    name: "Rideau",
    file: "sussex",
    a: [296.3, 536.8],
    b: [278.5, 526.5],
    along: 12.7,
    wide: 4.4,
    leaves: 2,
    z: 65.95,
    high: 14.2,
  },
  {
    node: 6754800392,
    name: "Parliament",
    file: "parliament",
    a: [-192.9, 57.8],
    b: [-177.4, 67.2],
    along: 11.9,
    wide: 6.6,
    leaves: 2,
    z: 71.31,
    high: 4.7,
    own: 667112585,
    ring: [
      [-192.9, 57.8],
      [-177.4, 67.2],
      [-179.0, 70.1],
      [-194.5, 60.5],
    ],
  },
  {
    node: 6761549846,
    name: "Parliament",
    file: "heritage",
    a: [-185.8, 85.4],
    b: [-185.2, 88.7],
    along: 1.68,
    wide: 3.1,
    leaves: 1,
    z: 71.72,
    high: 53.5,
    low: true,
  },
  {
    node: 6816442980,
    name: "Parliament",
    file: "queen",
    a: [-224.1, 12.9],
    b: [-232.3, 8.8],
    along: 5.7,
    wide: 5.6,
    leaves: 2,
    z: 71.08,
    high: 14.5,
  },
  {
    node: 6754800393,
    name: "Lyon",
    file: "moon",
    a: [-653.4, -221.9],
    b: [-670.4, -231.6],
    along: 7.7,
    wide: 6.6,
    leaves: 2,
    z: 72.97,
    high: 4.4,
  },
  {
    node: 6816315803,
    name: "Lyon",
    file: "lyon",
    a: [-644.3, -237.6],
    b: [-653.4, -221.9],
    along: 15.2,
    wide: 4.6,
    leaves: 2,
    z: 73.01,
    high: 4.4,
  },
  {
    node: 6816362732,
    name: "Lyon",
    file: "ville",
    a: [-591.5, -156.6],
    b: [-546.3, -129.0],
    along: 21.8,
    wide: 5.6,
    leaves: 2,
    z: 72.0,
    high: 16.3,
  },
  {
    node: 6816362736,
    name: "Lyon",
    file: "podium",
    a: [-591.5, -156.6],
    b: [-546.3, -129.0],
    along: 5.9,
    wide: 5.6,
    leaves: 2,
    z: 72.04,
    high: 16.3,
  },
];
const frame = ({ a, b, along, z }) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    w = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
    n = [w[1], -w[0]],
    m = [a[0] + w[0] * along, a[1] + w[1] * along];
  return {
    w: [...w, 0],
    n: [...n, 0],
    p: (u, e, h) => [m[0] + w[0] * u + n[0] * e, m[1] + w[1] * u + n[1] * e, z + h],
    face: (Math.atan2(n[1], n[0]) * 180) / Math.PI,
  };
};
/** A flat ring with its edge: across is the way it spreads, out the way its face looks. */
const ring = (s, mid, across, out, [r0, r1], thick, tone, detail, both) => {
  const d = penOf(s),
    n = detail ? 28 : 10,
    at = (t, r, e) =>
      [0, 1, 2].map((k) => mid[k] + across[k] * Math.cos(t) * r + (k === 2 ? Math.sin(t) * r : 0) + out[k] * e),
    none = Array.from({ length: 4 }, () => [0, 0, 1e6, 0]);
  for (let k = 0; k < n; k += 1) {
    const [t, u] = [(k / n) * Math.PI * 2, ((k + 1) / n) * Math.PI * 2],
      h = (t + u) / 2,
      way = [0, 1, 2].map((q) => across[q] * Math.cos(h) + (q === 2 ? Math.sin(h) : 0));
    for (const e of both ? [-1, 1] : [1])
      d.face(
        [
          at(t, r0, (e * thick) / 2),
          at(t, r1, (e * thick) / 2),
          at(u, r1, (e * thick) / 2),
          at(u, r0, (e * thick) / 2),
        ],
        out.map((v) => v * e),
        "plaster",
        tone,
        none,
      );
    if (both) {
      d.face(
        [at(t, r1, -thick / 2), at(u, r1, -thick / 2), at(u, r1, thick / 2), at(t, r1, thick / 2)],
        way,
        "plaster",
        tone,
        none,
      );
      d.face(
        [at(t, r0, -thick / 2), at(u, r0, -thick / 2), at(u, r0, thick / 2), at(t, r0, thick / 2)],
        way.map((v) => -v),
        "plaster",
        tone,
        none,
      );
    }
  }
};
const station = (row) => (s, _x, _y, detail) => {
  const { w, n, p, face } = frame(row),
    d = penOf(s),
    H = row.wide / 2,
    OUT = 0.42,
    TOP = 2.62,
    box = (u0, u1, e0, e1, z0, z1, look, tone) =>
      s.bar(
        p((u0 + u1) / 2, e0, (z0 + z1) / 2),
        p((u0 + u1) / 2, e1, (z0 + z1) / 2),
        u1 - u0,
        look,
        [0, 0, 1],
        z1 - z0,
        tone,
      );
  const sheet = (u0, u1, e, z0, z1, look, tone) => {
    const l = u1 - u0,
      h = z1 - z0;
    d.face([p(u0, e, z0), p(u1, e, z0), p(u1, e, z1), p(u0, e, z1)], n, look, tone, [
      [0, 0, l, h],
      [l, 0, l, h],
      [l, h, l, h],
      [0, h, l, h],
    ]);
  };
  if (row.ring) {
    const high = row.high,
      low = row.z;
    row.ring.forEach((a, k) => {
      const b = row.ring[(k + 1) % 4],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        m = [(b[1] - a[1]) / l, (a[0] - b[0]) / l, 0],
        part = (z0, z1, look, tone, off = 0) =>
          d.face(
            [
              [a[0] + m[0] * off, a[1] + m[1] * off, low + z0],
              [b[0] + m[0] * off, b[1] + m[1] * off, low + z0],
              [b[0] + m[0] * off, b[1] + m[1] * off, low + z1],
              [a[0] + m[0] * off, a[1] + m[1] * off, low + z1],
            ],
            m,
            look,
            tone,
            [
              [0, 0, l, z1 - z0],
              [l, 0, l, z1 - z0],
              [l, z1 - z0, l, z1 - z0],
              [0, z1 - z0, l, z1 - z0],
            ],
          );
      part(-1, 0.7, "concrete", [0.4, 0.38, 0.35]);
      part(0.7, high - 0.7, "curtain:1");
      part(high - 0.7, high, "plaster", STEEL, 0.03);
      if (detail) {
        const posts = Math.max(1, Math.round(l / 3));
        for (let q = 0; q <= posts; q += 1) {
          const t = q / posts,
            x = a[0] + (b[0] - a[0]) * t,
            y = a[1] + (b[1] - a[1]) * t;
          s.bar([x, y, low], [x, y, low + high], 0.14, "plaster", m, 0.14, STEEL);
        }
      }
    });
    d.face(
      row.ring.map((q) => [...q, low + high]),
      [0, 0, 1],
      "flat",
      [0.32, 0.32, 0.31],
    );
  }
  for (const e of [-1, 1]) box(e > 0 ? H - 0.16 : -H, e > 0 ? H : -H + 0.16, 0, OUT, -0.5, TOP, "plaster", FRAME);
  box(-H, H, 0, OUT, TOP, TOP + 0.12, "plaster", FRAME);
  box(-H - 0.05, H + 0.05, 0, OUT + 0.08, TOP + 0.12, TOP + 0.84, "plaster", BOARD);
  /** Doors to one side, a wall of glass to the other, as on William Street. */
  const pair = 1.9,
    doors = Math.min(H * 2 - 0.32, row.leaves * pair + (row.leaves - 1) * 0.12),
    from = -H + 0.16,
    rest = from + doors + 0.1;
  if (!detail) sheet(-H + 0.16, H - 0.16, OUT - 0.1, 0, TOP, "curtain:1");
  else {
    const each = (doors - (row.leaves - 1) * 0.12) / row.leaves;
    for (let k = 0; k < row.leaves; k += 1)
      for (const q of [0, 1]) {
        const u0 = from + k * (each + 0.12) + (q * each) / 2 + 0.01,
          u1 = u0 + each / 2 - 0.02,
          e = OUT - 0.1;
        sheet(u0 + 0.08, u1 - 0.08, e, 0.12, TOP - 0.1, "curtain:1");
        for (const [a, b] of [
          [u0, u0 + 0.09],
          [u1 - 0.09, u1],
        ])
          box(a, b, e - 0.02, e + 0.05, 0.02, TOP - 0.02, "plaster", FRAME);
        for (const [z0, z1] of [
          [0.02, 0.2],
          [1.02, 1.14],
          [TOP - 0.14, TOP - 0.02],
        ])
          box(u0 + 0.09, u1 - 0.09, e - 0.02, e + 0.05, z0, z1, "plaster", FRAME);
        const grip = q ? u0 + 0.16 : u1 - 0.16;
        s.bar(p(grip, e + 0.1, 0.85), p(grip, e + 0.1, 1.35), 0.035, "bronze", n, 0.035, WHITE);
      }
    for (let k = 1; k < row.leaves; k += 1)
      box(from + k * (each + 0.12) - 0.12, from + k * (each + 0.12), OUT - 0.14, OUT, 0, TOP, "plaster", FRAME);
    if (H - 0.16 - rest > 0.3) {
      box(rest - 0.1, rest, OUT - 0.14, OUT, 0, TOP, "plaster", FRAME);
      box(rest, H - 0.16, 0, OUT - 0.06, -0.4, 0.28, "concrete", [0.4, 0.38, 0.35]);
      sheet(rest, H - 0.16, OUT - 0.1, 0.28, TOP, "curtain:1");
    }
  }
  const sign = TOP + 0.48,
    front = OUT + 0.09;
  sheet(-H - 0.05, -H + 0.67, front, TOP + 0.12, TOP + 0.84, "plaster", WHITE);
  ring(s, p(-H + 0.31, front + 0.01, sign), w, n, [0.105, 0.25], 0.01, RED, detail, false);
  const [x, y, z] = p(0.2, 0, sign - 0.15);
  letters(
    s,
    { at: [x, y], face, from: z, tone: WHITE, out: front + 0.015, look: "plaster" },
    word(row.name, 0.34),
    false,
  );
  /** The canopy: panes on steel arms. */
  if (!row.low) {
    const Z = TOP + 1.02,
      far = 1.75,
      rise = 0.22,
      u = H + 0.25;
    s.put(
      "glass",
      [p(-u, 0.05, Z), p(-u, far, Z + rise), p(u, far, Z + rise), p(u, 0.05, Z)].reverse(),
      [n[0] * -0.12, n[1] * -0.12, 0.99],
      [
        [0, 0, 1, 3],
        [1, 0, 1, 3],
        [1, 1, 1, 3],
        [0, 1, 1, 3],
      ],
      3,
    );
    const arms = Math.max(1, Math.round((u * 2) / 1.6));
    for (let k = 0; k <= arms; k += detail ? 1 : arms) {
      const a = -u + (k * u * 2) / arms;
      s.bar(p(a, 0.02, Z - 0.09), p(a, far, Z + rise - 0.05), 0.06, "plaster", [0, 0, 1], 0.13, STEEL);
    }
    s.bar(p(-u, far, Z + rise - 0.03), p(u, far, Z + rise - 0.03), 0.06, "plaster", [0, 0, 1], 0.1, STEEL);
  }
  /** The red ring stands out from the wall, so that it is seen along the street. */
  const up = row.high > 7 ? 5.35 : row.high + 0.1,
    hold = Math.min(up, row.high - 0.2),
    side = row.wide > 4 ? -H + 0.2 : 0,
    mid = p(side, 0.98, up);
  ring(s, mid, n, w, [0.23, 0.56], 0.2, RED, detail, true);
  s.bar(p(side, -0.05, hold), p(side, 0.56, hold), 0.08, "plaster", [0, 0, 1], 0.08, STEEL);
};
export const STATIONS = DOORS.map((row) => {
  const { p } = frame(row),
    [x, y] = p(0, 0.6, 0),
    H = row.wide / 2,
    flat = (q) => q.slice(0, 2).map((v) => +v.toFixed(2)),
    front = [-1, 0, 1].map((k) => [...flat(p(k * H * 0.7, 1.6, 0)), 2]);
  return {
    name: `${row.name} station`,
    file: `station-${row.file}`,
    x: +x.toFixed(2),
    y: +y.toFixed(2),
    z: 0,
    r: +H.toFixed(1),
    ...(row.own && { own: [row.own] }),
    many: true,
    clears: front,
    free: front,
    walls: [
      [flat(p(-H, 0, 0)), flat(p(H, 0, 0)), flat(p(H, 0.45, 0)), flat(p(-H, 0.45, 0))],
      ...(row.ring ? [row.ring] : []),
    ],
    draw: station(row),
  };
});
