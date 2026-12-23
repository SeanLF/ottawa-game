import { grow, pairs, polygon } from './kit.js';
import { crenels } from './parts.js';

const STONE = '#b29c74';
const PALE = '#cbb88e';
const COPPER = '#7a9c7f';
const BRONZE = '#4d4a3a';
const GRANITE = '#b9a396';
const square = (size, u = 0, w = 0) => polygon(u, w, size / Math.SQRT2, 4, Math.PI / 4);
const CORNERS = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

const pinnacle = (kit, u, w, y, tall, r = 0.7) =>
  kit.lathe(
    u,
    w,
    [
      [r, y - tall * 0.5],
      [r, y],
      [r * 1.4, y + 0.1],
      [0, y + tall],
    ],
    4,
    Math.PI / 4,
  );

function peaceTower(kit) {
  const shaft = square(10);
  const lancets = (low, high, bays, storeys, w, h) => {
    kit.use('rubble', STONE, 'pointed', w, h);
    for (const [a, b] of pairs(shaft)) kit.wall(a, b, low, high, bays, storeys);
  };
  lancets(0, 13, 1, 1, 0.5, 0.86);
  lancets(13, 40, 2, 3, 0.2, 0.7);
  kit.unlit = true;
  lancets(40, 60, 2, 1, 0.52, 0.92);
  kit.unlit = false;
  kit.use('ashlar', PALE).band(shaft, 12.6, 13.2, 0.4);
  kit.band(shaft, 39.4, 40.2, 0.5);
  for (const [s, t] of CORNERS) {
    const [u, w] = [s * 5.1, t * 5.1];
    kit.use('rubble', STONE).lathe(
      u,
      w,
      [
        [2.1, 0],
        [2.1, 14],
        [1.75, 16],
        [1.75, 39],
        [1.45, 41],
        [1.45, 71],
      ],
      8,
      Math.PI / 8,
      { smooth: false },
    );
    kit.use('ashlar', PALE).lathe(
      u,
      w,
      [
        [1.45, 71],
        [1.75, 71.3],
        [1.4, 72.4],
        [0, 79],
      ],
      8,
      Math.PI / 8,
      { smooth: false },
    );
  }
  const clock = square(10.8);
  kit.use('ashlar', PALE).band(shaft, 59.6, 60.6, 0.8);
  kit.use('rubble', STONE).walls(clock, 60.4, 70);
  kit.use('ashlar', PALE).band(clock, 69.4, 70.2, 0.5);
  crenels(kit, clock, 70.2, 0.8);
  for (const [k, l] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    const disc = (r, out, hex, surface) => {
      kit.use(surface, hex);
      const at = (a) => [k * out - l * Math.cos(a) * r, 65.2 + Math.sin(a) * r, l * out + k * Math.cos(a) * r];
      for (let i = 0; i < 24; i++)
        kit.triangle([k * out, 65.2, l * out], at(((i + 1) / 24) * 6.2832), at((i / 24) * 6.2832));
    };
    disc(3.1, 5.48, '#5a5138', 'bronze');
    disc(2.6, 5.56, '#e9e1c6', 'plain');
    kit.use('plain', '#1f1d1a');
    const hand = (a, r, wide) => {
      const at = (s, t) => {
        const [x, y] = [Math.sin(a) * t + Math.cos(a) * s, Math.cos(a) * t - Math.sin(a) * s];
        return [k * 5.62 + l * x, 65.2 + y, l * 5.62 - k * x];
      };
      kit.quad(at(-wide, -0.4), at(wide, -0.4), at(wide, r), at(-wide, r));
    };
    hand(-1.05, 1.5, 0.17);
    hand(1.05, 2.3, 0.11);
  }
  kit.use('copper', COPPER).lathe(
    0,
    0,
    [
      [7.1, 70],
      [5.6, 73],
      [1.5, 85.5],
    ],
    4,
    Math.PI / 4,
  );
  kit.use('bronze', '#66735f').lathe(
    0,
    0,
    [
      [1.7, 85.5],
      [1.4, 87.4],
      [0.12, 88.6],
      [0.1, 98],
    ],
    8,
  );
  for (const [k, l] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    kit.use('copper', COPPER).lathe(
      k * 4,
      l * 4,
      [
        [1, 72],
        [1, 75],
        [0, 78],
      ],
      4,
      Math.PI / 4,
    );
  }
  const cloth = (s0, s1, y0, y1, hex, off) => {
    kit.use('plain', hex);
    const [a, b, c, d] = [
      [s0, y0, off],
      [s1, y0, off],
      [s1, y1, off],
      [s0, y1, off],
    ];
    kit.quad(a, b, c, d);
    kit.quad(d, c, b, a);
  };
  cloth(0.1, 1.9, 94, 97.6, '#c4161c', 0);
  cloth(1.9, 5.3, 94, 97.6, '#f2efe8', 0);
  cloth(5.3, 7.1, 94, 97.6, '#c4161c', 0);
  for (const off of [0.03, -0.03]) cloth(3, 4.2, 95.1, 96.6, '#c4161c', off);
}

function library(kit) {
  const ring = (r) => polygon(0, 0, r, 16, Math.PI / 16);
  const lancets = (r, low, high, w, h) => {
    kit.use('rubble', STONE, 'pointed', w, h);
    for (const [a, b] of pairs(ring(r))) kit.wall(a, b, low, high, r > 16 ? 2 : 1, 1);
  };
  lancets(19, 0, 11, 0.42, 0.7);
  kit.use('ashlar', PALE).band(ring(19), 10.6, 11.4, 0.5);
  kit.use('copper', COPPER).lathe(
    0,
    0,
    [
      [19.6, 11.4],
      [13.6, 16],
    ],
    16,
    Math.PI / 16,
    { smooth: false },
  );
  lancets(13.6, 14, 29, 0.52, 0.84);
  kit.use('ashlar', PALE).band(ring(13.6), 28.4, 29.4, 0.6);
  for (let i = 0; i < 16; i++) {
    const a = Math.PI / 16 + (i / 16) * Math.PI * 2;
    const at = (r, y, s) => [Math.cos(a) * r - Math.sin(a) * s, y, Math.sin(a) * r + Math.cos(a) * s];
    kit.use('rubble', STONE).box(Math.cos(a) * 19.6, Math.sin(a) * 19.6, 1.9, 1, 0, 15.5, [Math.cos(a), Math.sin(a)]);
    kit.use('ashlar', PALE);
    pinnacle(kit, Math.cos(a) * 19.6, Math.sin(a) * 19.6, 17, 5, 0.75);
    for (const s of [0.35, -0.35]) {
      const arm = [at(13.4, 22.6, s), at(19.4, 13.6, s), at(19.4, 15.6, s), at(13.4, 25, s)];
      kit.quad(...(s > 0 ? arm.toReversed() : arm));
    }
    kit.quad(at(13.4, 25, -0.35), at(19.4, 15.6, -0.35), at(19.4, 15.6, 0.35), at(13.4, 25, 0.35));
    pinnacle(kit, Math.cos(a) * 13.9, Math.sin(a) * 13.9, 30.5, 4.6, 0.6);
  }
  kit.use('copper', COPPER).lathe(
    0,
    0,
    [
      [14.2, 29.4],
      [12.4, 31.4],
      [6.4, 42.5],
    ],
    16,
    Math.PI / 16,
    { smooth: false },
  );
  kit.use('copper', COPPER, 'pointed', 0.56, 0.8).lathe(
    0,
    0,
    [
      [5.4, 42.2],
      [5.4, 46.6],
    ],
    16,
    Math.PI / 16,
    { smooth: false, bays: 1 },
  );
  kit.use('copper', COPPER).lathe(
    0,
    0,
    [
      [6.3, 46.4],
      [2.2, 51.5],
      [2.2, 53],
      [2.7, 53.2],
      [0, 58],
    ],
    16,
    Math.PI / 16,
    { smooth: false },
  );
}

function figure(kit, u, w, y, tall, lean = 0) {
  kit.tube(
    [
      [u, y, w],
      [u, y + tall * 0.48, w + lean * 0.5],
      [u, y + tall * 0.82, w + lean],
      [u, y + tall * 0.86, w + lean],
    ],
    [tall * 0.14, tall * 0.11, tall * 0.16, tall * 0.05],
    6,
  );
  kit.lathe(
    u,
    w + lean,
    [
      [0, y + tall * 0.84],
      [tall * 0.08, y + tall * 0.92],
      [0, y + tall],
    ],
    6,
  );
}

function warMemorial(kit) {
  kit.use('ashlar', GRANITE);
  kit.box(0, 0, 17, 24, 0, 0.5);
  kit.box(0, 0, 13, 19, 0.5, 1);
  kit.box(0, 0, 9, 15.5, 1, 2.4);
  for (const s of [-1, 1]) {
    kit.box(s * 3.35, 0, 2.3, 4.6, 2.4, 13);
    kit.box(s * 2, 0, 0.8, 4.4, 10.4, 13);
    kit.box(s * 3.7, 0, 2.4, 5.2, 2.4, 4);
  }
  kit.box(0, 0, 9, 4.6, 12, 15.2);
  kit.box(0, 0, 9.8, 5.3, 15.2, 15.9);
  kit.box(0, 0, 6, 3.4, 15.9, 16.8);
  kit.use('bronze', '#4f6155');
  for (const s of [-1, 1]) {
    figure(kit, s * 0.95, 0, 16.8, 4.5);
    kit.triangle([s * 1.2, 20.2, -0.3], [s * 3.4, 21.3, -1], [s * 1.5, 17.8, -0.5]);
    kit.triangle([s * 1.2, 20.2, -0.3], [s * 1.5, 17.8, -0.5], [s * 3.4, 21.3, -1]);
    kit.tube(
      [
        [s * 1.2, 20, 0.2],
        [s * 1.5, 21.4, 0.9],
      ],
      0.16,
    );
  }
  kit.use('bronze', '#3f4a42');
  for (let i = 0; i < 19; i++) {
    const [row, side] = [Math.floor(i / 2), i % 2 ? 1 : -1];
    figure(kit, side * (0.8 + kit.random() * 0.7), 6.4 - row * 1.15 + kit.random() * 0.4, 2.4, 2.4, 0.5);
  }
  for (const s of [-1, 1]) kit.box(s * 1.1, -5.4, 0.22, 2, 2.5, 4.5);
  kit.tube(
    [
      [0, 3.4, -6.8],
      [0, 4.1, -3],
    ],
    [0.45, 0.24],
    8,
  );
}

function spider(kit) {
  kit.use('bronze', BRONZE);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const wave = 0.88 + (i % 3) * 0.09;
    const at = (r, y, turn = 0) => [Math.cos(a + turn) * r * wave, y, Math.sin(a + turn) * r * wave];
    kit.tube(
      [at(0.7, 7), at(2.1, 9), at(3.5, 9.2, 0.06), at(4.5, 6.8, 0.1), at(5.1, 3.6, 0.04), at(5.8, 0)],
      [0.34, 0.26, 0.22, 0.24, 0.15, 0.05],
      5,
    );
  }
  const ball = (w, y, r, tall) =>
    kit.lathe(
      0,
      w,
      Array.from({ length: 7 }, (_, i) => {
        const t = (i / 6) * Math.PI;
        return [Math.sin(t) * r, y - Math.cos(t) * tall];
      }),
      10,
    );
  ball(0.6, 7.4, 1, 0.9);
  ball(-1.2, 7.7, 1.35, 1.3);
  kit.use('bronze', '#a7a293');
  ball(-0.4, 5.6, 0.75, 1.1);
}

const CRYSTAL = [
  [1, 0],
  [1, 0.46],
  [0.72, 0.64],
  [0.76, 0.66],
  [0.38, 0.88],
  [0, 1],
];

function crystal(kit, u, w, r, tall) {
  kit.use('glass', '#93b6ba', 'curtain', 0.93, 0.93);
  kit.lathe(
    u,
    w,
    CRYSTAL.map(([a, b]) => [a * r, b * tall]),
    8,
    Math.PI / 8,
    { smooth: false, bays: Math.max(2, Math.round(r / 3)), storeys: Math.max(2, Math.round(tall / 9)) },
  );
  kit.use('concrete', GRANITE);
  for (const [s, t] of polygonPoints(u, w, r, 8)) kit.box(s, t, 1.1, 1.1, 0, tall * 0.5);
  for (const [s, t] of polygonPoints(u, w, r * 1.02, 8)) {
    kit.use('glass', '#93b6ba', 'curtain', 0.9, 0.9);
    kit.lathe(
      s,
      t,
      [
        [r * 0.24, tall * 0.44],
        [r * 0.24, tall * 0.54],
        [0, tall * 0.7],
      ],
      4,
      Math.PI / 4,
    );
  }
}

const polygonPoints = (u, w, r, n) => pairs(polygon(u, w, r, n, Math.PI / n)).map(([a]) => a);

function gallery(kit, item) {
  const [l, d] = item.size;
  crystal(kit, l * 0.34, d * 0.16, 15.5, 43);
  crystal(kit, l * 0.36, -d * 0.44, 8.5, 24);
  const [u, from, to] = [l * 0.42, -d * 0.4, d * 0.08];
  const bays = 16;
  const step = (to - from) / bays;
  kit.use('concrete', GRANITE);
  for (let i = 0; i <= bays; i++) for (const s of [-4.5, 4.5]) kit.box(u + s, from + i * step, 1.3, 1, 0, 11);
  kit.use('glass', '#93b6ba', 'curtain', 0.92, 0.92);
  for (const s of [-1, 1]) {
    const [a, b] = [
      [u + s * 4.3, s > 0 ? from : to],
      [u + s * 4.3, s > 0 ? to : from],
    ];
    kit.wall(a, b, 0, 11, bays * 2, 4);
    const ridge = [
      [u + s * 5, 11, a[1]],
      [u, 16, a[1]],
      [u, 16, b[1]],
      [u + s * 5, 11, b[1]],
    ];
    kit.quad(...ridge, [
      [bays * 2, 0],
      [bays * 2, 3],
      [0, 3],
      [0, 0],
    ]);
  }
}

function historyMuseum(kit, item, style, look) {
  const ring = item.parts[0].rings[0];
  const [cos, sin] = [Math.cos(item.turn), Math.sin(item.turn)];
  const river = [0.8 * cos - 0.6 * sin, 0.8 * sin + 0.6 * cos];
  const edges = pairs(ring).filter(([a, b]) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return ((b[1] - a[1]) * river[0] - (b[0] - a[0]) * river[1]) / l > 0.72;
  });
  const middle = edges.reduce(([u, w], [a]) => [u + a[0] / edges.length, w + a[1] / edges.length], [0, 0]);
  const reach = 46;
  const line = edges.flat().filter((p) => Math.hypot(p[0] - middle[0], p[1] - middle[1]) < reach);
  const across = [-river[1], river[0]];
  const spread = line.map((p) => (p[0] - middle[0]) * across[0] + (p[1] - middle[1]) * across[1]);
  const front = Math.max(...line.map((p) => (p[0] - middle[0]) * river[0] + (p[1] - middle[1]) * river[1]));
  const half = Math.min(reach, Math.max(...spread.map(Math.abs)));
  const n = 18;
  const at = (s, back, y) => {
    const bow = (s * s) / 210;
    const [a, b] = [s, front + 3 - bow - back];
    return [middle[0] + across[0] * a + river[0] * b, y, middle[1] + across[1] * a + river[1] * b];
  };
  const PROFILE = [
    [-3, 20.5],
    [0, 23],
    [7, 27.5],
    [16, 30],
    [27, 28],
    [38, 21],
  ];
  for (let i = 0; i < n; i++) {
    const [s, t] = [-half + (i / n) * half * 2, -half + ((i + 1) / n) * half * 2];
    kit.use('glass', '#7f9fa0', 'curtain', 0.93, 0.95);
    kit.quad(at(t, 0, 0), at(s, 0, 0), at(s, 0, 21), at(t, 0, 21), [
      [i * 2, 0],
      [i * 2 + 2, 0],
      [i * 2 + 2, 7],
      [i * 2, 7],
    ]);
    const dip = (v) => 1 - (Math.abs(v) / half) ** 4 * 0.35;
    for (let k = 0; k + 1 < PROFILE.length; k++) {
      const [[b0, y0], [b1, y1]] = [PROFILE[k], PROFILE[k + 1]];
      kit.use('copper', COPPER);
      kit.quad(at(t, b0, y0 * dip(t)), at(s, b0, y0 * dip(s)), at(s, b1, y1 * dip(s)), at(t, b1, y1 * dip(t)));
    }
    if (i % 2 === 0) {
      const [u, , w] = at(s, -1.4, 0);
      kit.use('plain', '#e5dfcd').lathe(
        u,
        w,
        [
          [0.7, 0],
          [0.6, 20.8],
        ],
        8,
      );
    }
  }
  kit.use('copper', COPPER);
  for (const s of [-half, half]) {
    const fan = PROFILE.map(([b, y]) => at(s, b, y * 0.65));
    const foot = at(s, 38, 8);
    for (let k = 0; k + 1 < fan.length; k++)
      s > 0 ? kit.triangle(foot, fan[k + 1], fan[k]) : kit.triangle(foot, fan[k], fan[k + 1]);
  }
  for (const [u, w, r] of [
    [-item.size[0] * 0.2, -item.size[1] * 0.04, 17],
    [item.size[0] * 0.22, item.size[1] * 0.1, 14],
  ]) {
    kit.use(style.wall, look.trim).walls(polygon(u, w, r, 24), 12, 20);
    kit.use('copper', COPPER).lathe(
      u,
      w,
      [
        [r + 1, 20],
        [r * 0.8, 23.4],
        [r * 0.45, 25.4],
        [0, 26],
      ],
      24,
    );
  }
}

function aberdeen(kit, item, style, look) {
  const [l, d] = item.size;
  const drum = square(21);
  kit.use(style.wall, look.wall, 'round', 0.6, 0.72);
  for (const [a, b] of pairs(drum)) kit.wall(a, b, 8, 22.5, 4, 1);
  kit.use(style.wall, look.trim).band(drum, 21.6, 22.6, 0.7);
  kit.use('tin', look.roof).lid(grow(drum, 0.5), 22.6);
  const arc = Array.from({ length: 9 }, (_, i) => (i / 8) * (Math.PI / 2));
  kit.lathe(
    0,
    0,
    arc.map((t) => [10 * Math.cos(t), 22.6 + 7.6 * Math.sin(t)]),
    28,
  );
  kit.use(style.wall, look.trim, 'round', 0.5, 0.8).lathe(
    0,
    0,
    [
      [2.1, 29.6],
      [2.1, 32.6],
    ],
    8,
    0,
    { smooth: false, bays: 1 },
  );
  kit.use('tin', look.roof).lathe(
    0,
    0,
    [
      [2.7, 32.6],
      [1.9, 34],
      [0.2, 35.4],
      [0.1, 39],
    ],
    12,
  );
  const cupola = (u, w, r, y) => {
    kit.use(style.wall, look.wall, 'round', 0.44, 0.7);
    kit.lathe(
      u,
      w,
      [
        [r, 0],
        [r, y],
      ],
      8,
      Math.PI / 8,
      { smooth: false, bays: 1, storeys: 2 },
    );
    kit.use('tin', look.roof).lathe(
      u,
      w,
      [
        [r * 1.16, y],
        [r * 1.05, y + r * 0.6],
        [r * 0.55, y + r * 1.2],
        [0.12, y + r * 1.5],
        [0.08, y + r * 2.6],
      ],
      16,
    );
  };
  for (const [s, t] of CORNERS) {
    cupola((s * l) / 2 - s * 3, t * (d / 2 - 2.6), 3, 13);
    cupola(s * 7.5, t * (d / 2 - 0.4), 2.2, 16);
  }
  for (const s of [-1, 1]) {
    kit.use(style.wall, look.trim, 'round', 0.62, 0.8);
    const [a, b] = [s * 7, s * (d / 2 + 0.7)];
    kit.wall([a, b], [-a, b], 0, 14.5, 3, 1);
    kit.use(style.wall, look.wall);
    kit.triangle([-a, 14.5, b], [a, 14.5, b], [0, 19.5, b]);
  }
}

function warMuseum(kit, item) {
  const [l, d] = item.size;
  const fin = [
    [l * 0.02, 8, -d * 0.12],
    [l * 0.3, 8, -d * 0.2],
    [l * 0.34, 25, -d * 0.19],
  ];
  const deep = fin.map(([u, y, w]) => [u - 4, y, w + 15]);
  kit.use('copper', '#86a083', 'slit', 0.16, 0.5);
  kit.triangle(fin[0], fin[2], fin[1]);
  kit.triangle(deep[0], deep[1], deep[2]);
  kit.quad(fin[1], fin[2], deep[2], deep[1], [
    [0, 0],
    [0, 4],
    [5, 4],
    [5, 0],
  ]);
  kit.quad(fin[0], deep[0], deep[2], fin[2]);
}

function marquee(kit, item, _style, look) {
  const [l, d] = item.size;
  const w = d / 2;
  const wide = Math.min(l * 0.36, 9);
  kit.use('plain', '#2c2320').box(0, w + 1.6, wide * 2, 3.2, 3.6, 4.9);
  kit.use('sign', '#ffd890').box(0, w + 1.65, wide * 2 - 0.4, 3.3, 3.9, 4.6);
  kit.use('plain', '#8f2a22').box(wide * 0.8, w + 1, 0.9, 2, 5.6, item.eaves + 3);
  kit.use('sign', '#ff9a4a').box(wide * 0.8, w + 1, 1, 0.5, 6, item.eaves + 2.6);
  kit.use('plain', look.trim).box(0, w + 0.2, wide * 2.2, 0.5, item.eaves - 2, item.eaves + 1.6);
  kit.use('ashlar', look.trim, 'round', 0.56, 0.8);
  kit.wall([wide, w + 0.3], [-wide, w + 0.3], 5.4, item.eaves - 2, 3, 1);
}

export const ICONS = {
  'peace-tower': peaceTower,
  library,
  'war-memorial': warMemorial,
  spider,
  gallery,
  'history-museum': historyMuseum,
  aberdeen,
  'war-museum': warMuseum,
  marquee,
};
