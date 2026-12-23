import { inPolygons } from '../../core/geom.js';
import { pairs, polygon } from './kit.js';

const length = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const along = ([a, b], t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const facing = (edge) => {
  const l = length(edge) || 1;
  const d = [(edge[1][0] - edge[0][0]) / l, (edge[1][1] - edge[0][1]) / l];
  return { d, out: [d[1], -d[0]] };
};

export function openWall(kit, style, look, edge, low, high, storeys) {
  const [opening, bay, w, h] = style.window;
  const l = length(edge);
  const bays = l < bay * 0.62 ? 0 : Math.max(1, Math.round(l / bay));
  const blank = style.sparse && kit.random() < 0.4;
  kit.use(style.wall, look.wall, bays && !blank ? opening : 'none', w * look.wide, h);
  kit.wall(edge[0], edge[1], low, high, bays, storeys);
  return bays;
}

export function crenels(kit, ring, y, size = 1.4) {
  for (const edge of pairs(ring)) {
    const n = Math.floor(length(edge) / (size * 2));
    const { d, out } = facing(edge);
    for (let i = 0; i < n; i++) {
      const [u, w] = along(edge, (i + 0.5) / n);
      kit.box(u - out[0] * 0.25, w - out[1] * 0.25, size, 0.5, y, y + size, d);
    }
  }
}

export function buttresses(kit, edge, bays, low, high) {
  if (bays < 2) return;
  const { d, out } = facing(edge);
  for (let i = 0; i <= bays; i++) {
    const [u, w] = along(edge, i / bays);
    kit.pier(u + out[0] * 0.45, w + out[1] * 0.45, 0.75, 1, low, high * 0.62, d);
    kit.pier(u + out[0] * 0.25, w + out[1] * 0.25, 0.65, 0.6, high * 0.62, high * 0.9, d);
  }
}

export function pilasters(kit, edge, bays, low, high) {
  const { d, out } = facing(edge);
  for (let i = 0; i <= bays; i++) {
    const [u, w] = along(edge, i / bays);
    kit.pier(u + out[0] * 0.12, w + out[1] * 0.12, 0.7, 0.4, low, high, d);
  }
}

export function dormers(kit, style, look, ring, eaves, slope, spacing) {
  for (const edge of pairs(ring)) {
    const n = Math.floor(length(edge) / spacing);
    const { d, out } = facing(edge);
    for (let i = 0; i < n; i++) {
      const [u, w] = along(edge, (i + 0.5) / n);
      const [wide, tall, back] = [0.85, 1.9, 0.5];
      const base = eaves + back * slope;
      const reach = back + (tall + 0.9) / slope;
      const at = (s, r, y) => [u + d[0] * s - out[0] * r, y, w + d[1] * s - out[1] * r];
      const cell = [
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0],
      ].map(([a, b]) => [a + i * 3, b]);
      kit.use(style.wall, look.trim, style.window[0] === 'pointed' ? 'pointed' : 'flat', 0.6, 0.8);
      kit.quad(
        at(-wide, back, base - 0.4),
        at(-wide, back, base + tall),
        at(wide, back, base + tall),
        at(wide, back, base - 0.4),
        cell,
      );
      kit.triangle(at(-wide, back, base + tall), at(0, back, base + tall + 0.9), at(wide, back, base + tall));
      kit.use(style.roof, look.roof);
      kit.quad(
        at(-wide, back, base - 0.4),
        at(-wide, reach, base - 0.4),
        at(-wide, reach, base + tall),
        at(-wide, back, base + tall),
      );
      kit.quad(
        at(wide, back, base - 0.4),
        at(wide, back, base + tall),
        at(wide, reach, base + tall),
        at(wide, reach, base - 0.4),
      );
      const [l, r] = [wide + 0.2, back - 0.25];
      kit.quad(
        at(-l, r, base + tall - 0.15),
        at(-l, reach, base + tall - 0.15),
        at(0, reach, base + tall + 1),
        at(0, r, base + tall + 1),
      );
      kit.quad(
        at(0, r, base + tall + 1),
        at(0, reach, base + tall + 1),
        at(l, reach, base + tall - 0.15),
        at(l, r, base + tall - 0.15),
      );
    }
  }
}

export function chimneys(kit, style, look, ring, eaves, slope, count) {
  const edges = pairs(ring).filter((e) => length(e) > 6);
  for (let i = 0; i < count && edges.length; i++) {
    const edge = edges[Math.floor(((i + 0.5) / count) * edges.length)];
    const { d, out } = facing(edge);
    const [u, w] = along(edge, 0.3 + kit.random() * 0.4);
    const back = 2.6;
    const p = [u - out[0] * back, w - out[1] * back];
    if (!inPolygons([[ring]], ...p)) continue;
    const top = eaves + back * slope + 3 + kit.random();
    kit.use(style.wall, look.wall).box(...p, 1.9, 0.9, eaves - 1, top, d);
    kit.use(style.wall, look.trim).box(...p, 2.2, 1.2, top, top + 0.3, d);
  }
}

const crossOn = (kit, u, y, w, size) => {
  kit.use('bronze', '#8c7a4a');
  kit.box(u, w, 0.18, 0.18, y, y + size);
  kit.box(u, w, size * 0.55, 0.18, y + size * 0.6, y + size * 0.72);
};

const TOPS = {
  pyramid({ kit, style, look, u, w, r, y, rise, sides, phase }) {
    kit.use(style.roof, look.roof).lathe(
      u,
      w,
      [
        [r * 1.1, y],
        [r * 0.78, y + rise * 0.24],
        [0, y + rise],
      ],
      sides,
      phase,
    );
    kit.use('bronze', '#5b5a4c').box(u, w, 0.14, 0.14, y + rise - 0.4, y + rise + 2);
  },
  hip({ kit, style, look, u, w, r, y, rise, sides, phase }) {
    kit.use(style.roof, look.roof).lathe(
      u,
      w,
      [
        [r * 1.08, y],
        [0, y + rise],
      ],
      sides,
      phase,
    );
  },
  cone({ kit, style, look, u, w, r, y, rise }) {
    kit.use(style.roof, look.roof).lathe(
      u,
      w,
      [
        [r * 1.12, y],
        [r * 0.84, y + rise * 0.2],
        [0, y + rise],
      ],
      16,
    );
    kit.use('bronze', '#5b5a4c').box(u, w, 0.14, 0.14, y + rise - 0.4, y + rise + 2.2);
  },
  chateau({ kit, style, look, u, w, r, y, rise, sides, phase, size }) {
    kit.use(style.roof, look.roof);
    kit.lathe(
      u,
      w,
      [
        [r * 1.08, y],
        [r * 0.9, y + rise * 0.14],
        [r * 0.32, y + rise * 0.9],
      ],
      sides,
      phase,
    );
    kit.lid(polygon(u, w, r * 0.32, sides, phase), y + rise * 0.9);
    kit.use('bronze', '#6d7f70').walls(polygon(u, w, r * 0.33, sides, phase), y + rise * 0.9, y + rise * 0.96);
    kit.box(u - r * 0.2, w, 0.12, 0.12, y + rise * 0.9, y + rise * 1.1);
    kit.box(u + r * 0.2, w, 0.12, 0.12, y + rise * 0.9, y + rise * 1.1);
    if (size > 7) dormers(kit, style, look, polygon(u, w, r, sides, phase), y, 1.8, 4.2);
  },
  mansard({ kit, style, look, u, w, r, y, rise, sides, phase }) {
    const steps = [
      [1.06, 0],
      [0.86, 0.22],
      [0.74, 0.55],
      [0.7, 0.92],
    ];
    kit.use(style.roof, look.roof).lathe(
      u,
      w,
      steps.map(([a, b]) => [r * a, y + rise * b]),
      sides,
      phase,
    );
    kit.lid(polygon(u, w, r * 0.7, sides, phase), y + rise * 0.92);
    kit.use('bronze', '#4b5550').walls(polygon(u, w, r * 0.72, sides, phase), y + rise * 0.9, y + rise);
    dormers(kit, style, look, polygon(u, w, r, sides, phase), y, 3, 4);
  },
  spire({ kit, style, look, u, w, r, y, rise, size }) {
    kit.use(style.wall, look.trim);
    for (const [s, t] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ])
      kit.lathe(
        u + s * size * 0.44,
        w + t * size * 0.44,
        [
          [0.65, y - 1],
          [0.65, y + 1.6],
          [0, y + 5],
        ],
        4,
        Math.PI / 4,
      );
    kit.use(style.roof, look.roof).lathe(
      u,
      w,
      [
        [r * 0.8, y],
        [r * 0.62, y + rise * 0.1],
        [0, y + rise],
      ],
      8,
      Math.PI / 8,
      { smooth: false },
    );
    crossOn(kit, u, y + rise - 0.5, w, 2.6);
  },
  'tin-spire'({ kit, look, u, w, r, y, rise }) {
    const stage = (from, to, wide) => {
      kit.use('tin', look.roof, 'round', 0.62, 0.84);
      kit.lathe(
        u,
        w,
        [
          [wide, y + from],
          [wide, y + to],
        ],
        8,
        Math.PI / 8,
        { smooth: false, bays: 1 },
      );
      kit.use('tin', look.roof).band(polygon(u, w, wide, 8, Math.PI / 8), y + to - 0.4, y + to, 0.45);
    };
    kit.use('tin', look.roof).lathe(
      u,
      w,
      [
        [r * 1.02, y],
        [r * 0.72, y + 1.6],
      ],
      8,
      Math.PI / 8,
      { smooth: false },
    );
    kit.unlit = true;
    stage(1.4, 7, r * 0.7);
    stage(7, 11, r * 0.52);
    kit.unlit = false;
    kit.use('tin', look.roof).lathe(
      u,
      w,
      [
        [r * 0.6, y + 11],
        [r * 0.36, y + 12.6],
        [0, y + rise],
      ],
      8,
      Math.PI / 8,
      { smooth: false },
    );
    crossOn(kit, u, y + rise - 0.4, w, 2.8);
  },
  crenel({ kit, style, look, u, w, r, y, sides, phase }) {
    kit.use('concrete', '#6f6d66').lid(polygon(u, w, r, sides, phase), y - 0.6);
    kit.use(style.wall, look.trim);
    crenels(kit, polygon(u, w, r, sides, phase), y, 0.9);
  },
  flat({ kit, u, w, r, y, sides, phase }) {
    kit.use('concrete', '#6f6d66').lid(polygon(u, w, r, sides, phase), y);
  },
  chimney({ kit, u, w, r, y, sides, phase }) {
    kit.use('brick', '#5d3a2e').band(polygon(u, w, r * 0.82, sides, phase), y - 1.6, y - 0.6, 0.4);
    kit.use('plain', '#1d1b1a').lid(polygon(u, w, r * 0.8, sides, phase), y - 0.05);
  },
  'glass-hex'({ kit, u, w, r, y, sides, phase }) {
    kit.use('concrete', '#8a7c6a').lid(polygon(u, w, r, sides, phase), y);
  },
  'lantern-glass'({ kit, u, w, r, y, sides, phase }) {
    kit.use('glass', '#a9c4c4', 'curtain', 0.92, 0.94).lid(polygon(u, w, r, sides, phase), y);
  },
  dome({ kit, style, look, u, w, r, y, rise, sides }) {
    const arc = Array.from({ length: 9 }, (_, i) => (i / 8) * (Math.PI / 2));
    kit.use(style.wall, look.trim).band(polygon(u, w, r, sides), y - 0.5, y, 0.4);
    kit.use('copper', look.dome).lathe(
      u,
      w,
      arc.map((t) => [r * Math.cos(t), y + rise * Math.sin(t)]),
      24,
    );
    kit.use('bronze', '#8c7a4a').lathe(
      u,
      w,
      [
        [0.5, y + rise - 0.2],
        [0.3, y + rise + 0.9],
        [0, y + rise + 2],
      ],
      8,
    );
  },
  onion({ kit, style, look, u, w, r, y, rise, sides }) {
    const line = [
      [0.8, 0],
      [1.02, 0.14],
      [1.06, 0.26],
      [0.86, 0.46],
      [0.46, 0.66],
      [0.16, 0.82],
      [0, 1],
    ];
    kit.use(style.wall, look.trim).band(polygon(u, w, r, sides), y - 0.5, y, 0.3);
    kit.use('copper', look.dome).lathe(
      u,
      w,
      line.map(([a, b]) => [r * a, y + rise * b]),
      20,
    );
    crossOn(kit, u, y + rise - 0.3, w, 2.4);
  },
};

const GLASS_TOPS = new Set(['lantern-glass', 'glass-hex']);

export function tower(kit, style, look, t) {
  const sides = t.sides ?? 4;
  const phase = Math.PI / sides;
  const r = t.size / 2 / Math.cos(Math.PI / sides);
  const [u, w] = t.at;
  const y = t.eaves;
  const ring = polygon(u, w, r, sides, phase);
  if (GLASS_TOPS.has(t.top)) {
    const low = t.top === 'glass-hex' ? 0 : 24;
    kit.use('glass', '#86a6a6', 'curtain', 0.92, 0.94);
    for (const [a, b] of pairs(ring)) kit.wall(a, b, low, y, Math.round(t.size / 2.4), Math.round((y - low) / 2.6));
  } else if (t.top === 'chimney') {
    kit.use('brick', '#7a4334').lathe(
      u,
      w,
      [
        [r, 0],
        [r * 0.82, y],
      ],
      sides,
      phase,
    );
  } else if (sides > 8) {
    kit.use(style.wall, look.wall, style.window[0], 0.3, 0.6);
    kit.lathe(
      u,
      w,
      [
        [r, 0],
        [r, y],
      ],
      sides,
      phase,
      { smooth: true, bays: t.size > 5 ? 1 : 0, storeys: Math.round(y / 4) },
    );
  } else {
    const belfry = Math.min(y * 0.3, 7.5);
    for (const edge of pairs(ring)) {
      openWall(
        kit,
        { ...style, sparse: false, window: ['slit', Math.max(3, t.size / 2), 0.2, 0.5] },
        { ...look, wide: 1 },
        edge,
        0,
        y - belfry,
        Math.max(1, Math.round((y - belfry) / 4.5)),
      );
      kit.use(style.wall, look.wall, style.window[0] === 'pointed' ? 'pointed' : 'round', 0.5, 0.74);
      kit.unlit = true;
      kit.wall(...edge, y - belfry, y, t.size > 7 ? 2 : 1, 1);
      kit.unlit = false;
    }
    kit.use(style.wall, look.trim).band(ring, y - belfry - 0.35, y - belfry, 0.25);
    kit.band(ring, y - 0.5, y, 0.35);
  }
  TOPS[t.top]({ kit, style, look, u, w, r, y, rise: t.rise, size: t.size, sides, phase });
}

export function portico(kit, style, look, p, half) {
  const [from, to, face] = p.at;
  const deep = 2.6;
  const turned = (s, t) => (p.side ? [t, -s] : [s, t]);
  const box = (s0, s1, t0, t1, low, high) => {
    const [a, b] = [turned(s0, t0), turned(s1, t1)];
    kit.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), low, high);
  };
  const front = Math.min(face, half) + deep;
  const top = p.height;
  kit.use(style.wall, look.trim);
  box(from - 1, to + 1, front - deep - 0.5, front + 1, 0, 0.8);
  box(from - 0.8, to + 0.8, front - deep - 0.5, front + 0.6, top - 1.7, top);
  const r = Math.min(0.95, (to - from) / p.columns / 3.4);
  for (let i = 0; i < p.columns; i++) {
    const [u, w] = turned(from + ((to - from) * (i + 0.5)) / p.columns, front - r * 0.4);
    if (p.square) kit.box(u, w, r * 1.7, r * 1.7, 0.8, top - 1.7);
    else
      kit.lathe(
        u,
        w,
        [
          [r * 1.25, 0.8],
          [r, 1.5],
          [r * 0.84, top - 2.6],
          [r * 1.25, top - 1.7],
        ],
        12,
      );
  }
  if (!p.pediment) return;
  const [a, b] = [from - 1, to + 1];
  const rise = (b - a) * 0.17;
  const at = (s, t, y) => {
    const [u, w] = turned(s, t);
    return [u, y, w];
  };
  const m = (a + b) / 2;
  kit.triangle(at(a, front + 0.6, top), at(b, front + 0.6, top), at(m, front + 0.6, top + rise));
  kit.use(style.roof, look.roof);
  kit.quad(
    at(a, front + 0.9, top),
    at(m, front + 0.9, top + rise + 0.2),
    at(m, front - 6, top + rise + 0.2),
    at(a, front - 6, top),
  );
  kit.quad(
    at(m, front + 0.9, top + rise + 0.2),
    at(b, front + 0.9, top),
    at(b, front - 6, top),
    at(m, front - 6, top + rise + 0.2),
  );
}
