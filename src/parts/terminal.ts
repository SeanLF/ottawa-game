// @ts-nocheck
/** The terminal of Ottawa's airport, measured in the laser scan: long metal roofs over bands of green glass on a pale base. A body runs along the building from u0 to u1; its section goes from the road side to the apron as [metres across, height]. */
import place from "./airport.json" with { type: "json" };
import { letters } from "./extras.ts";
import { unit } from "./sheet.ts";
import { word } from "./word.ts";

const [ax, ay] = place.axis,
  [mx, my] = place.middle,
  none = [0, 0, 1e6, 0],
  at = (u, v, z) => [mx + ax * u - ay * v, my + ay * u + ax * v, z];
const METAL = [0.43, 0.45, 0.46],
  PALE = [0.47, 0.44, 0.385],
  EDGE = [0.6, 0.61, 0.6],
  INK = [0.03, 0.035, 0.04],
  BODIES = [
    {
      u: [-118, 57.7],
      section: [
        [66, 14.6],
        [60, 16.6],
        [52, 18.3],
        [44, 19.6],
        [36, 20.5],
        [26, 21.1],
        [14, 21.4],
        [4.5, 21.4],
      ],
      base: [0, 0],
      over: [0, 1.4],
    },
    {
      u: [34, 57.7],
      section: [
        [4.5, 21.3],
        [-8, 20.7],
        [-22, 19.4],
        [-38.5, 17.8],
      ],
      base: [0, 4.6],
      over: [0, 1.2],
    },
    {
      u: [-176, 34],
      section: [
        [7, 17.2],
        [-6, 16.9],
        [-20.5, 15.9],
      ],
      base: [0, 0],
      over: [0, 1.6],
      open: [-118, 34],
    },
    {
      u: [-66, 34],
      section: [
        [-20.5, 15.9],
        [-34.4, 14.7],
      ],
      base: [0, 0],
      over: [0, 1.6],
    },
    {
      u: [-176, -66],
      section: [
        [-20.5, 11.3],
        [-29.6, 10.8],
      ],
      base: [0, 4.6],
      over: [0, 1.2],
    },
    {
      u: [57.7, 97.5],
      section: [
        [6.4, 17.3],
        [-8, 16.8],
        [-20, 16.0],
        [-34.6, 15.1],
      ],
      base: [4.6, 4.6],
      over: [0.8, 1.4],
    },
    {
      u: [97.5, 144],
      section: [
        [3, 16.8],
        [-10, 16.6],
        [-22, 16.1],
      ],
      base: [4.6, 0],
      over: [0.8, 0.8],
    },
    {
      u: [97.5, 144],
      section: [
        [-22, 11.2],
        [-32.4, 10.8],
      ],
      base: [0, 4.6],
      over: [0, 1.2],
    },
    {
      u: [144, 285],
      section: [
        [2.4, 13.3],
        [-12, 12.6],
        [-33, 10.9],
      ],
      base: [4.6, 4.6],
      over: [0.9, 1.4],
    },
    {
      u: [-243, -176],
      section: [
        [5, 13.4],
        [-10, 12.3],
        [-30, 10.8],
      ],
      base: [4.6, 4.6],
      over: [0.9, 1.4],
    },
  ];
export const terminal = (s, fine) => {
  const quad = (p, up, walls, look, tone, round) => {
    const [a, b, c] = p,
      u = b.map((v, k) => v - a[k]),
      w = c.map((v, k) => v - a[k]),
      n = unit([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]),
      fits = n[0] * up[0] + n[1] * up[1] + n[2] * up[2] >= 0;
    s.put(
      "solid",
      fits ? p : [...p].reverse(),
      fits ? n : n.map((v) => -v),
      fits ? walls : [...walls].reverse(),
      look,
      tone,
      fits ? round : round && [...round].reverse(),
    );
  };
  const side = (u0, u1, v, low, high, base, out) => {
    const long = u1 - u0,
      up = at(0, out, 0).map((q, k) => q - at(0, 0, 0)[k]),
      foot = Math.max(low, base);
    if (base > low)
      quad(
        [at(u0, v, low), at(u1, v, low), at(u1, v, base), at(u0, v, base)],
        up,
        [
          [0, 0, long, base - low],
          [long, 0, long, base - low],
          [long, base - low, long, base - low],
          [0, base - low, long, base - low],
        ],
        "plaster",
        PALE,
      );
    const open = place.doors.filter((d) => d.side === v && d.at > u0 && d.at < u1).sort((a, b) => a.at - b.at),
      walls = [u0, ...open.flatMap((d) => [d.at - d.half, d.at + d.half]), u1],
      pane = (a, b, z0, z1) =>
        quad(
          [at(a, v, z0), at(b, v, z0), at(b, v, z1), at(a, v, z1)],
          up,
          [
            [a - u0, z0 - foot, long, high - foot],
            [b - u0, z0 - foot, long, high - foot],
            [b - u0, z1 - foot, long, high - foot],
            [a - u0, z1 - foot, long, high - foot],
          ],
          "curtain:7",
        );
    for (let k = 0; k < walls.length; k += 2) {
      pane(walls[k], walls[k + 1], foot, high);
      if (fine)
        s.bar(
          at(walls[k], v + out * 0.05, foot),
          at(walls[k + 1], v + out * 0.05, foot),
          0.3,
          "steel",
          [0, 0, 1],
          0.4,
          EDGE,
        );
    }
    for (const d of open) {
      pane(d.at - d.half, d.at + d.half, d.high, high);
      for (const e of [-1, 1])
        s.bar(
          at(d.at + e * (d.half + 0.09), v + out * 0.16, -0.3),
          at(d.at + e * (d.half + 0.09), v + out * 0.16, d.high + 0.18),
          0.36,
          "steel",
          [ax, ay, 0],
          0.18,
          EDGE,
        );
      s.bar(
        at(d.at - d.half, v + out * 0.16, d.high + 0.09),
        at(d.at + d.half, v + out * 0.16, d.high + 0.09),
        0.36,
        "steel",
        [0, 0, 1],
        0.18,
        EDGE,
      );
    }
    if (!fine) return;
    for (let k = 1, m = Math.floor(long / 7.9); k < m; k += 1)
      s.bar(
        at(
          u0 + (long * k) / m,
          v + out * 0.22,
          open.find((d) => Math.abs(d.at - u0 - (long * k) / m) < d.half + 0.3)?.high ?? foot,
        ),
        at(u0 + (long * k) / m, v + out * 0.22, high - 0.15),
        0.18,
        "steel",
        [ax, ay, 0],
        0.44,
        EDGE,
      );
  };
  for (const {
    u: [u0, u1],
    section,
    base,
    over,
    open,
  } of BODIES) {
    const norm = section.map((_, k) => {
        const a = section[Math.max(0, k - 1)],
          b = section[Math.min(section.length - 1, k + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]),
          n = [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
        return n[1] < 0 ? n.map((v) => -v) : n;
      }),
      up3 = ([v, z]) => [-ay * v, ax * v, z],
      roof = section.map(([v, z]) => [v, z]);
    const [f, l] = [section[0], section.at(-1)];
    if (over[0]) roof.unshift([f[0] + over[0], f[1] + (over[0] * (f[1] - section[1][1])) / (f[0] - section[1][0])]);
    if (over[1]) {
      const q = section.at(-2);
      roof.push([l[0] - over[1], l[1] - (over[1] * (q[1] - l[1])) / (q[0] - l[0])]);
    }
    const steep = (v) => {
      const k = section.findIndex((p) => p[0] <= v);
      return norm[k < 0 ? norm.length - 1 : k];
    };
    for (let k = 1; k < roof.length; k += 1) {
      const [a, b] = [roof[k - 1], roof[k]],
        run = Math.hypot(a[0] - b[0], a[1] - b[1]),
        n = [steep(a[0]), steep(a[0]), steep(b[0]), steep(b[0])].map(up3);
      quad(
        [
          at(u0 - 0.5, a[0], a[1] + 0.28),
          at(u1 + 0.5, a[0], a[1] + 0.28),
          at(u1 + 0.5, b[0], b[1] + 0.28),
          at(u0 - 0.5, b[0], b[1] + 0.28),
        ],
        [0, 0, 1],
        [
          [0, 0, u1 - u0, -run],
          [u1 - u0, 0, u1 - u0, -run],
          [u1 - u0, run, u1 - u0, -run],
          [0, run, u1 - u0, -run],
        ],
        "metal",
        METAL,
        n,
      );
    }
    for (const [v, z] of [roof[0], roof.at(-1)])
      s.bar(at(u0 - 0.5, v, z + 0.08), at(u1 + 0.5, v, z + 0.08), 0.22, "steel", [0, 0, 1], 0.5, EDGE);
    if (over[1] && fine)
      quad(
        [
          at(u0, l[0], l[1]),
          at(u1, l[0], l[1]),
          at(u1, l[0] - over[1], l[1] - 0.05),
          at(u0, l[0] - over[1], l[1] - 0.05),
        ],
        [0, 0, -1],
        [none, none, none, none],
        "steel",
        EDGE,
      );
    for (const [u, out] of [
      [u0, -1],
      [u1, 1],
    ])
      for (let k = 1; k < section.length; k += 1) {
        const [a, b] = [section[k - 1], section[k]],
          wide = f[0] - l[0],
          x = f[0] - a[0],
          y = f[0] - b[0],
          foot = Math.max(...base, 0),
          top = Math.max(...section.map((p) => p[1])) - foot;
        if (foot)
          quad(
            [at(u, a[0], -1), at(u, b[0], -1), at(u, b[0], foot), at(u, a[0], foot)],
            [ax * out, ay * out, 0],
            [none, none, none, none],
            "plaster",
            PALE,
          );
        quad(
          [at(u, a[0], foot), at(u, b[0], foot), at(u, b[0], b[1]), at(u, a[0], a[1])],
          [ax * out, ay * out, 0],
          [
            [x, 0, wide, top],
            [y, 0, wide, top],
            [y, b[1] - foot, wide, top],
            [x, a[1] - foot, wide, top],
          ],
          "curtain:7",
        );
        s.bar(at(u, a[0], a[1] + 0.1), at(u, b[0], b[1] + 0.1), 0.24, "steel", [0, 0, 1], 0.5, EDGE);
      }
    if (open)
      for (const [p, q] of [
        [u0, open[0]],
        [open[1], u1],
      ]) {
        if (q - p > 1) side(p, q, f[0], -1, f[1], 4.6, 1);
      }
    else side(u0, u1, f[0], -1, f[1], Math.max(0, base[0]), 1);
    side(u0, u1, l[0], -1, l[1], Math.max(0, base[1]), -1);
  }
  for (const { text, u, up } of fine ? place.names : [])
    letters(
      s,
      {
        at: at(u, 66.34, 0).slice(0, 2),
        face: (Math.atan2(ax, -ay) * 180) / Math.PI,
        from: up,
        tone: INK,
        look: "plaster",
        out: 0.03,
      },
      word(text, 0.5),
      false,
    );
  for (let k = 0; k < (fine ? 12 : 0); k += 1) {
    const u = -111 + (k * 163) / 11;
    s.bar(at(u, 71.5, -0.5), at(u, 69.5, 13.6), 0.42, "steel", [ax, ay, 0], 0.42, EDGE);
  }
  s.bar(at(-118.5, 69.4, 14), at(58.2, 69.4, 14), 7.2, "steel", [0, 0, 1], 0.32, EDGE);
  for (const [x, y] of [
    [-93, 21.6],
    [-20, 21.6],
    [40, 21.6],
  ])
    if (fine) s.bar(at(x - 7, 18, y), at(x + 7, 18, y), 5, "plaster", [0, 0, 1], 1.6, METAL);
  for (const [x0, y0, x1, y1, top] of place.bridges) {
    const d = unit([x1 - x0, y1 - y0, 0]),
      a = [x0, y0, top - 1.4],
      long = Math.hypot(x1 - x0, y1 - y0),
      b = [x1, y1, top - 2.3],
      p = (t, z) => [x0 + d[0] * t, y0 + d[1] * t, z];
    s.bar(a, b, 3.1, "plaster", [0, 0, 1], 2.8, PALE);
    if (!fine) continue;
    for (const e of [-1.56, 1.56])
      s.bar(
        [a[0] - d[1] * e, a[1] + d[0] * e, a[2] + 0.35],
        [b[0] - d[1] * e, b[1] + d[0] * e, b[2] + 0.35],
        0.05,
        "curtain:7",
        [0, 0, 1],
        0.9,
      );
    s.bar(p(long - 0.2, top - 3.9), p(long + 2.8, top - 3.9), 4.2, "plaster", [0, 0, 1], 3.6, EDGE);
    for (const t of [long * 0.12, long * 0.72]) {
      s.bar(p(t, -0.5), p(t, top - 2.8 - (0.9 * t) / long), 0.5, "steel", d, 0.5, METAL);
      s.bar(
        p(t, top - 3.1 - (0.9 * t) / long).map((v, k) => v - (k < 2 ? [-d[1], d[0]][k] * 1.9 : 0)),
        p(t, top - 3.1 - (0.9 * t) / long).map((v, k) => v + (k < 2 ? [-d[1], d[0]][k] * 1.9 : 0)),
        0.4,
        "steel",
        [0, 0, 1],
        0.5,
        METAL,
      );
    }
  }
};
/** What holds a walker off at the back, where the house on the map ends three metres before its real wall: that strip, open at its doors. */
export const TERMINAL_WALLS = (() => {
  const v = -34.4,
    [u0, u1] = [-66, 34],
    back = place.doors.filter((d) => d.side === v).sort((a, b) => a.at - b.at),
    ends = [u0, ...back.flatMap((d) => [d.at - d.half, d.at + d.half]), u1],
    strips = [];
  for (let k = 0; k < ends.length; k += 2)
    strips.push(
      [
        [ends[k], v],
        [ends[k + 1], v],
        [ends[k + 1], -30],
        [ends[k], -30],
      ].map(([u, w]) =>
        at(u, w, 0)
          .slice(0, 2)
          .map((q) => +q.toFixed(2)),
      ),
    );
  return strips;
})();
