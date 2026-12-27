// @ts-nocheck
import { existsSync, statSync } from "node:fs";
import { BufferAttribute, BufferGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { writer } from "../../tools/models/glb.ts";
import { TILT } from "./press.ts";
import { builder, DARK, KIND, p3, RUBBER, STEEL } from "./shapes.ts";
import { io } from "./source.ts";

const [to] = process.argv.slice(2),
  write = writer(io, true),
  PAINT = { kind: KIND.paint };
const slab = (b, bottom, top, colour, o) => {
  const g = new BufferGeometry(),
    at = [],
    face = (...q) => {
      for (const k of [0, 1, 2, 0, 2, 3]) at.push(...q[k]);
    };
  const [a, c] = [bottom, top].map(([w, l, y, z]) => [
    [-w, y, z - l],
    [w, y, z - l],
    [w, y, z + l],
    [-w, y, z + l],
  ]);
  for (let k = 0; k < 4; k += 1) {
    const n = (k + 1) % 4;
    face(a[k], c[k], c[n], a[n]);
  }
  face(...a);
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.computeVertexNormals();
  b.add(g, colour, o);
};
const RIBS = 8,
  canopy = (b, r, edge, top, grow, colour, o) => {
    const at = [],
      rings = b.fine ? 5 : 2,
      across = b.fine ? 4 : 1,
      spot = (ring, turn) => {
        const t = ring / rings,
          rib = Math.abs(((turn * RIBS) % 1) - 0.5) * 2,
          sag = (1 - rib) * t * t,
          a = turn * Math.PI * 2,
          reach = ((r * Math.sin(t * 1.25)) / Math.sin(1.25)) * (1 - 0.09 * sag);
        return [
          Math.cos(a) * reach * grow,
          edge +
            ((top - edge) * (Math.cos(t * 1.25) - Math.cos(1.25))) / (1 - Math.cos(1.25)) +
            0.035 * sag -
            (1 - grow) * 0.2,
          Math.sin(a) * reach * grow,
        ];
      };
    for (let k = 0; k < RIBS * across; k += 1)
      for (let ring = 0; ring < rings; ring += 1) {
        const [q, n] = [k / RIBS / across, (k + 1) / RIBS / across],
          [a, c, d, e] = [spot(ring, q), spot(ring + 1, q), spot(ring + 1, n), spot(ring, n)];
        const faces = ring ? [a, e, d, a, d, c] : [a, d, c];
        at.push(...(grow < 1 ? faces.reverse() : faces).flat());
      }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
    g.computeVertexNormals();
    b.add(g, colour, o);
  };
const pramWheel = (b, x, r, z, part) => {
  const o = { part },
    side = b.at(x, r, z, 0, Math.PI / 2);
  b.add(new TorusGeometry(r - 0.016, 0.016, b.fine ? 7 : 4, b.fine ? 28 : 12), RUBBER, { ...o, m: side });
  b.tube([p3(x - 0.018, r, z), p3(x + 0.018, r, z)], 0.022, STEEL, { ...o, sides: 8 });
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * Math.PI * 2;
    b.tube([p3(x, r, z), p3(x, r + Math.cos(a) * (r - 0.03), z + Math.sin(a) * (r - 0.03))], 0.008, STEEL, {
      ...o,
      sides: 4,
    });
  }
};
export const PRAM = { handle: [1.0, 0], rear: [0.15, 0.3], front: [0.11, 0.98] };
/** A strap in its own measures, bent around each body by the shader of the props: metres beside its middle line, the way along it, metres above the cloth. */
const strap = (b, [t0, t1], [wide0, wide1], thick, side, many) => {
  const at = [],
    up = [],
    edge = (t) => {
      const w = wide0 + (wide1 - wide0) * ((t - t0) / (t1 - t0));
      return [
        [-w, t, -0.004],
        [-w, t, thick],
        [w, t, thick],
        [w, t, -0.004],
      ];
    },
    WAYS = [
      [-1, 0, 0],
      [0, 0, 1],
      [1, 0, 0],
    ];
  for (let k = 0; k < many; k += 1) {
    const [a, c] = [k, k + 1].map((q) => edge(t0 + ((t1 - t0) * q) / many));
    WAYS.forEach((n, q) => {
      const four = [a[q], c[q], c[q + 1], a[q + 1]],
        order = side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const o of order) {
        at.push(...four[o]);
        up.push(...n);
      }
    });
  }
  return new BufferGeometry()
    .setAttribute("position", new BufferAttribute(new Float32Array(at), 3))
    .setAttribute("normal", new BufferAttribute(new Float32Array(up), 3));
};
const BUILD = {
  pack: (b) => {
    const part = 3,
      soft = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, b.fine ? 3 : 1, r),
      put = (g, colour, x, y, z, o = {}) =>
        b.add(g, colour, { part, m: b.at(x, y, z, o.rx ?? 0), kind: o.kind ?? KIND.plain });
    put(soft(0.29, 0.43, 0.13, 0.05), "#ffffff", 0, -0.215, -0.062, PAINT);
    put(soft(0.225, 0.2, 0.05, 0.022), "#e4e4e4", 0, -0.3, -0.137, PAINT);
    put(soft(0.27, 0.05, 0.12, 0.022), "#8c8c8c", 0, -0.413, -0.062, PAINT);
    if (!b.fine)
      return void [1, -1].forEach((side) => {
        b.add(strap(b, [0, 1], [0.03, 0.022], 0.012, side, 7), "#5a5a5a", { ...PAINT, part: side > 0 ? 4 : 5 });
      });
    put(soft(0.236, 0.007, 0.054, 0.003), DARK, 0, -0.207, -0.136);
    b.tube(
      Array.from({ length: 13 }, (_, k) => {
        const a = (k / 12) * Math.PI;
        return p3(Math.cos(a) * 0.132, -0.16 + Math.sin(a) ** 0.6 * 0.138, -0.104 + Math.sin(a) * 0.004);
      }),
      0.0035,
      DARK,
      { part },
    );
    b.tube(
      [p3(-0.03, -0.012, -0.03), p3(-0.024, 0.022, -0.03), p3(0.024, 0.022, -0.03), p3(0.03, -0.012, -0.03)],
      0.006,
      DARK,
      { part },
    );
    for (const side of [1, -1]) {
      put(soft(0.02, 0.15, 0.085, 0.009), "#707070", side * 0.147, -0.33, -0.06, PAINT);
      b.add(strap(b, [0, 1], [0.031, 0.024], 0.013, side, 26), "#5a5a5a", { ...PAINT, part: side > 0 ? 4 : 5 });
      b.add(strap(b, [1, 2], [0.011, 0.011], 0.005, side, 12), DARK, { part: side > 0 ? 4 : 5 });
    }
  },
  cup: (b) => {
    const n = b.fine ? 20 : 8;
    b.add(new CylinderGeometry(0.041, 0.031, 0.105, n, 1), "#ffffff", { ...PAINT, m: b.at(0, 0.012, 0.012) });
    b.add(new CylinderGeometry(0.0395, 0.035, 0.046, n, 1, true), "#8a6a48", {
      m: b.at(0, 0.008, 0.012, 0, 0, 0, [1.03, 1, 1.03]),
    });
    b.add(new CylinderGeometry(0.039, 0.0435, 0.012, n, 1), "#1d1e20", { m: b.at(0, 0.07, 0.012) });
  },
  phone: (b) => {
    b.add(new RoundedBoxGeometry(0.073, 0.15, 0.009, b.fine ? 2 : 1, 0.004), "#ffffff", {
      ...PAINT,
      m: b.at(0, 0.045, 0.02, 0.6),
    });
    b.box(0.066, 0.14, 0.001, "#9fb4c9", 0, 0.0477, 0.0159, { rx: 0.6 });
  },
  umbrella: (b) => {
    b.tube([p3(0, -0.02, 0), p3(0, 0.96, 0)], 0.006, STEEL, { sides: 6 });
    b.tube(
      [p3(0, 0.05, 0), p3(0, -0.05, 0), p3(0, -0.12, 0), p3(0, -0.155, 0.028), p3(0, -0.12, 0.056)],
      0.0125,
      DARK,
      {},
    );
    b.tube([p3(0, 0.94, 0), p3(0, 0.995, 0)], 0.008, STEEL, { thin: 0.003, sides: 5 });
    canopy(b, 0.58, 0.68, 0.94, 1, "#ffffff", PAINT);
    canopy(b, 0.58, 0.68, 0.94, 0.985, "#8a8a8a", PAINT);
    if (b.fine)
      for (let k = 0; k < RIBS; k += 1) {
        const a = (k / RIBS) * Math.PI * 2;
        b.tube([p3(0, 0.64, 0), p3(Math.cos(a) * 0.28, 0.855, Math.sin(a) * 0.28)], 0.0025, STEEL, { sides: 3 });
      }
  },
  bag: (b) => {
    for (const s of [1, -1])
      b.tube(
        [
          p3(s * 0.045, -0.155, 0.09),
          p3(s * 0.03, -0.05, 0.055),
          p3(0, 0.002, 0.03),
          p3(0, 0.002, -0.03),
          p3(s * 0.03, -0.05, -0.055),
          p3(s * 0.045, -0.155, -0.09),
        ],
        0.0045,
        "#6f6250",
        {},
      );
    slab(b, [0.065, 0.15, -0.5, 0], [0.055, 0.165, -0.15, 0], "#ffffff", PAINT);
    slab(b, [0.052, 0.16, -0.19, 0], [0.052, 0.16, -0.151, 0], "#9a9a9a", PAINT);
    b.add(new SphereGeometry(0.05, 7, 5), "#4f7a35", { m: b.at(0.005, -0.15, 0.08, 0, 0, 0, [0.9, 0.8, 1.3]) });
    b.add(new SphereGeometry(0.05, 7, 5), "#d8cfbd", { m: b.at(-0.01, -0.165, -0.05, 0, 0, 0, [0.8, 1, 1.4]) });
  },
  cane: (b) => {
    b.tube([p3(0, -0.02, 0), p3(0, -0.845, 0)], 0.0115, "#ffffff", { ...PAINT, thin: 0.009, sides: 8 });
    b.tube(
      [p3(0, -0.05, 0), p3(0, -0.012, 0.004), p3(0, 0.004, 0.028), p3(0, -0.002, 0.062), p3(0, -0.03, 0.078)],
      0.0125,
      "#ffffff",
      PAINT,
    );
    b.tube([p3(0, -0.055, 0), p3(0, -0.068, 0)], 0.0135, STEEL, { sides: 8 });
    b.tube([p3(0, -0.835, 0), p3(0, -0.87, 0)], 0.0125, RUBBER, { thin: 0.015, sides: 8 });
  },
  walker: (b) => {
    const H = 0.235,
      X = 0.262,
      R = 0.1,
      wheel = (x, z) => {
        b.add(new TorusGeometry(R - 0.017, 0.017, b.fine ? 7 : 4, b.fine ? 22 : 10), RUBBER, {
          m: b.at(x, R, z, 0, Math.PI / 2),
        });
        b.tube([p3(x - 0.014, R, z), p3(x + 0.014, R, z)], R - 0.03, "#b9bdc1", { sides: 12 });
      };
    for (const s of [1, -1]) {
      b.tube([p3(s * H, 0.875, -0.075), p3(s * H, 0.88, 0.055)], 0.0185, DARK, { sides: 10 });
      b.tube(
        [p3(s * H, 0.88, 0.05), p3(s * (H + 0.012), 0.865, 0.1), p3(s * X, 0.55, 0.19), p3(s * X, 0.12, 0.44)],
        0.0135,
        "#ffffff",
        PAINT,
      );
      b.tube([p3(s * X, 0.56, 0.187), p3(s * X, 0.12, -0.04)], 0.0135, "#ffffff", PAINT);
      if (b.fine)
        b.tube(
          [p3(s * H, 0.865, 0.045), p3(s * (H - 0.012), 0.82, 0.0), p3(s * (H - 0.012), 0.815, -0.06)],
          0.005,
          DARK,
          { sides: 6 },
        );
      wheel(s * (X + 0.02), 0.45);
      wheel(s * (X + 0.02), -0.05);
    }
    b.tube([p3(-X, 0.3, 0.05), p3(X, 0.3, 0.05)], 0.009, STEEL, { sides: 6 });
    b.tube([p3(-X, 0.3, 0.335), p3(X, 0.3, 0.335)], 0.009, STEEL, { sides: 6 });
    b.box(0.49, 0.028, 0.22, DARK, 0, 0.555, 0.2);
    b.box(0.4, 0.19, 0.16, "#2f3338", 0, 0.42, 0.21);
  },
  headphones: (b) => {
    const W = 0.092,
      band = Array.from({ length: b.fine ? 17 : 9 }, (_, k, a = (k / (b.fine ? 16 : 8)) * Math.PI) =>
        p3(Math.cos(a) * W, -0.02 + Math.sin(a) * 0.118, 0),
      );
    b.tube([p3(W, -0.05, 0), ...band, p3(-W, -0.05, 0)], 0.0065, "#ffffff", { ...PAINT, sides: b.fine ? 8 : 5 });
    for (const s of [1, -1]) {
      b.add(new CylinderGeometry(0.034, 0.037, 0.02, b.fine ? 22 : 9), "#ffffff", {
        ...PAINT,
        m: b.at(s * (W + 0.008), -0.055, 0, 0, 0, (s * -Math.PI) / 2),
      });
      b.add(new CylinderGeometry(0.036, 0.033, 0.016, b.fine ? 22 : 9), DARK, {
        m: b.at(s * (W - 0.01), -0.055, 0, 0, 0, (s * -Math.PI) / 2),
      });
    }
  },
  mic: (b) => {
    const on = (d) => p3(0, Math.sin(TILT) * d, Math.cos(TILT) * d),
      sides = b.fine ? 12 : 6;
    b.tube([on(-0.075), on(0.095)], 0.0125, DARK, { sides });
    b.tube([on(0.09), on(0.102)], 0.017, STEEL, { sides });
    b.add(new SphereGeometry(0.031, b.fine ? 16 : 8, b.fine ? 12 : 6), "#ffffff", {
      ...PAINT,
      m: b.at(0, on(0.13).y, on(0.13).z),
    });
  },
  cigarette: (b) => {
    const n = b.fine ? 8 : 5;
    b.add(new CylinderGeometry(0.0042, 0.0042, 0.06, n, 1), "#ffffff", { ...PAINT, m: b.at(0, 0.02, 0.07, 1.25) });
    b.add(new CylinderGeometry(0.0043, 0.0043, 0.02, n, 1), "#c98a4b", { m: b.at(0, 0.008, 0.032, 1.25) });
    b.add(new CylinderGeometry(0.0046, 0.0044, 0.008, n, 1), "#ff6a1c", { m: b.at(0, 0.031, 0.103, 1.25) });
  },
  bedroll: (b) => {
    const many = b.fine ? 24 : 7,
      round = b.fine ? 18 : 8,
      high = [
        [0, 0.29],
        [0.15, 0.3],
        [0.36, 0.325],
        [0.55, 0.315],
        [0.75, 0.335],
        [0.88, 0.32],
        [0.96, 0.2],
        [1, 0.04],
      ],
      wide = [
        [0, 0.29],
        [0.2, 0.29],
        [0.6, 0.25],
        [0.88, 0.24],
        [0.96, 0.19],
        [1, 0.1],
      ];
    const read = (rows, t) => {
      const k = Math.max(
          1,
          rows.findIndex(([q]) => q >= t),
        ),
        [a, p] = rows[k - 1],
        [c, q] = rows[k],
        u = (t - a) / (c - a),
        s = u * u * (3 - 2 * u);
      return p + (q - p) * s;
    };
    const spot = (k, n, more = 0) => {
      const t = k / many,
        a = (n / round) * Math.PI,
        fold = 1 + 0.02 * Math.sin(n * 1.1 + t * 17) + 0.022 * Math.sin(t * 41);
      return [
        Math.cos(a) * (read(wide, t) * fold + more),
        0.012 + Math.sin(a) ** 0.8 * (read(high, t) * fold + more),
        t * 1.02,
      ];
    };
    const cloth = (from, to, more, colour, o) => {
      const at = [];
      for (let k = from; k < to; k += 1)
        for (let n = 0; n < round; n += 1) {
          const [a, c, d, e] = [spot(k, n, more), spot(k + 1, n, more), spot(k + 1, n + 1, more), spot(k, n + 1, more)];
          at.push(...a, ...d, ...c, ...a, ...e, ...d);
        }
      const raw = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(at), 3)),
        g = mergeVertices(raw, 1e-4);
      g.computeVertexNormals();
      b.add(g.toNonIndexed(), colour, o);
    };
    cloth(0, many, 0, "#ffffff", PAINT);
    cloth(0, 1, 0.014, "#b9ad97", {});
    b.box(0.74, 0.012, 1.3, "#a5814f", 0, 0.006, 0.42);
    b.add(new RoundedBoxGeometry(0.3, 0.38, 0.2, b.fine ? 3 : 1, 0.06), "#33373d", {
      m: b.at(-0.56, 0.19, 0.0, -0.12),
    });
    b.add(new RoundedBoxGeometry(0.22, 0.17, 0.07, b.fine ? 3 : 1, 0.03), "#3f444b", {
      m: b.at(-0.56, 0.13, 0.11, -0.12),
    });
  },
  cart: (b) => {
    const wire = "#9da2a6",
      W = 0.24,
      floor = [0.13, 0.86, 0.47],
      mouth = [0.1, 0.98, 0.93],
      sides = b.fine ? 5 : 3,
      r = b.fine ? 0.0035 : 0.006;
    b.tube([p3(-W, 1.0, 0), p3(W, 1.0, 0)], 0.0145, "#7b2a2a", { sides: 10 });
    for (const s of [1, -1]) {
      b.tube(
        [p3(s * W, 1.0, 0), p3(s * W, 0.93, 0.09), p3(s * (W - 0.02), 0.2, 0.13), p3(s * (W - 0.04), 0.17, 0.82)],
        0.0125,
        STEEL,
        { sides: 7 },
      );
      for (const z of [0.18, 0.78]) {
        b.add(new TorusGeometry(0.048, 0.015, b.fine ? 6 : 4, b.fine ? 16 : 8), RUBBER, {
          m: b.at(s * (W - 0.03), 0.063, z, 0, Math.PI / 2),
        });
        b.tube([p3(s * (W - 0.03), 0.063, z), p3(s * (W - 0.03), 0.17, z)], 0.008, STEEL, { sides: 5 });
      }
      const many = b.fine ? 13 : 5;
      for (let k = 0; k <= many; k += 1) {
        const t = k / many;
        b.tube(
          [
            p3(s * (W - 0.03), floor[2], floor[0] + (floor[1] - floor[0]) * t),
            p3(s * W, mouth[2] - 0.06 * t, mouth[0] + (mouth[1] - mouth[0]) * t),
          ],
          r,
          wire,
          { sides },
        );
      }
      for (const q of b.fine ? [0, 0.33, 0.66, 1] : [0, 1])
        b.tube(
          [
            p3(s * (W - 0.03 + 0.03 * q), floor[2] + (mouth[2] - floor[2]) * q, floor[0] + (mouth[0] - floor[0]) * q),
            p3(
              s * (W - 0.03 + 0.03 * q),
              floor[2] + (mouth[2] - 0.06 - floor[2]) * q,
              floor[1] + (mouth[1] - floor[1]) * q,
            ),
          ],
          q === 1 ? 0.007 : r * 1.3,
          wire,
          { sides },
        );
    }
    const across = b.fine ? 8 : 4;
    for (let k = 0; k <= across; k += 1) {
      const x = -W + 0.03 + (2 * W - 0.06) * (k / across);
      for (const [z0, z1, y1] of [
        [floor[0], mouth[0], mouth[2]],
        [floor[1], mouth[1], mouth[2] - 0.06],
      ])
        b.tube([p3(x, floor[2], z0), p3(x, y1, z1)], r, wire, { sides });
      b.tube([p3(x, floor[2], floor[0]), p3(x, floor[2], floor[1])], r, wire, { sides });
    }
    const sack = (w, h, l, x, y, z, turn, colour, o = {}) =>
      b.add(new RoundedBoxGeometry(w, h, l, b.fine ? 3 : 1, Math.min(w, h, l) * 0.35), colour, {
        ...o,
        m: b.at(x, y, z, 0.05, turn),
      });
    sack(0.4, 0.36, 0.34, 0, 0.67, 0.32, 0.1, "#2e3238");
    sack(0.38, 0.3, 0.32, 0.01, 0.65, 0.66, -0.12, "#6b5b45");
    sack(0.3, 0.22, 0.28, 0.05, 0.93, 0.32, 0.3, "#8a8f94");
    b.add(new CylinderGeometry(0.11, 0.11, 0.44, b.fine ? 18 : 8), "#ffffff", {
      ...PAINT,
      m: b.at(0, 0.94, 0.63, 0, 0, Math.PI / 2),
    });
    for (const x of [0.12, -0.12])
      b.add(new CylinderGeometry(0.113, 0.113, 0.025, b.fine ? 18 : 8), DARK, {
        m: b.at(x, 0.94, 0.63, 0, 0, Math.PI / 2),
      });
    sack(0.13, 0.3, 0.24, W + 0.07, 0.66, 0.4, 0.05, "#d9d6cc");
  },
  leash: (b) => {
    const many = b.fine ? 10 : 4;
    b.tube(
      Array.from({ length: many + 1 }, (_, k) => p3(0, -4 * (k / many) * (1 - k / many), k / many)),
      0.006,
      "#ffffff",
      PAINT,
    );
  },
  pram: (b) => {
    const [hy, hz] = PRAM.handle,
      [rr, rz] = PRAM.rear,
      [fr, fz] = PRAM.front;
    b.tube([p3(-0.22, hy, hz), p3(0.22, hy, hz)], 0.0155, DARK, { sides: 10 });
    for (const s of [1, -1]) {
      b.tube(
        [
          p3(s * 0.22, hy, hz),
          p3(s * 0.235, hy - 0.06, hz + 0.03),
          p3(s * 0.235, 0.56, 0.42),
          p3(s * 0.225, fr + 0.06, fz - 0.03),
        ],
        0.011,
        STEEL,
        {},
      );
      b.tube([p3(s * 0.235, 0.6, 0.38), p3(s * 0.25, rr, rz)], 0.011, STEEL, { sides: 8 });
      pramWheel(b, s * 0.275, rr, rz, 1);
      pramWheel(b, s * 0.225, fr, fz, 2);
    }
    b.tube([p3(-0.27, rr, rz), p3(0.27, rr, rz)], 0.009, STEEL, { sides: 6 });
    b.box(0.36, 0.02, 0.42, DARK, 0, 0.3, 0.62);
    for (const s of [1, -1]) b.box(0.012, 0.13, 0.42, DARK, s * 0.18, 0.36, 0.62);
    b.box(0.36, 0.13, 0.012, DARK, 0, 0.36, 0.83);
    slab(b, [0.14, 0.33, 0.52, 0.7], [0.185, 0.4, 0.76, 0.7], "#ffffff", PAINT);
    b.box(0.36, 0.03, 0.42, "#ffffff", 0, 0.755, 0.88, PAINT);
    b.box(0.31, 0.02, 0.36, "#e8e2d6", 0, 0.72, 0.5);
    b.add(new SphereGeometry(0.075, b.fine ? 14 : 8, b.fine ? 10 : 6), "#c99a7e", { m: b.at(0, 0.765, 0.47) });
    b.add(new SphereGeometry(0.082, b.fine ? 14 : 8, b.fine ? 8 : 5, 0, Math.PI * 2, 0, Math.PI * 0.55), "#f1e6cf", {
      m: b.at(0, 0.77, 0.458, -0.7),
    });
    const hood = [],
      n = b.fine ? 10 : 5,
      m = b.fine ? 10 : 6,
      spot = (k, q) => {
        const a = -0.08 + (k / n) * 1.75,
          w = (q / m) * Math.PI,
          out = 0.4;
        return [
          Math.cos(w) * 0.19,
          0.755 + Math.sin(w) * Math.sin(a) * out,
          0.62 - Math.cos(a) * out * (0.55 + 0.45 * Math.sin(w)) + 0.0,
        ];
      };
    for (let k = 0; k < n; k += 1)
      for (let q = 0; q < m; q += 1) {
        const [a, c, d, e] = [spot(k, q), spot(k + 1, q), spot(k + 1, q + 1), spot(k, q + 1)];
        hood.push(...a, ...c, ...d, ...a, ...d, ...e);
        hood.push(...a, ...d, ...c, ...a, ...e, ...d);
      }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(hood), 3));
    g.computeVertexNormals();
    b.add(g, "#ffffff", PAINT);
  },
};
for (const [id, make] of Object.entries(BUILD))
  for (const level of ["near", "far"]) {
    const b = builder(level === "near"),
      { h } = b,
      path = `${to}/folk/prop-${id}-${level}.glb`;
    if (existsSync(path)) {
      console.log(path, "is there already and the page may read it");
      continue;
    }
    make(b);
    const tris = await write(
      path,
      new Float32Array(h.at),
      new Float32Array(h.up),
      {
        COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(h.tone), true],
        _PART: ["SCALAR", 1, Uint8Array, new Uint8Array(h.part), false],
      },
      new Uint32Array(h.index),
    );
    console.log(id, level, tris, "tris", (statSync(path).size / 1e3).toFixed(0), "KB");
  }
