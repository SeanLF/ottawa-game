// @ts-nocheck
/**
 * Ādisōke, 555 Albert Street, by Diamond Schmitt and KWC: the library of the city and of the country. Bands of pale limestone and long windows on a warm wooden ground floor, two halves with a joint of glass between them, a storey all of glass on top and over it one timber roof that rises and falls, with grass and solar cells.
 * Outline from the map (OSM way 1271833261), ground from our own data. The form after two pictures of its designers on adisoke.ca, only looked at.
 * Guessed: all heights (the roof 24 to 28.5 m over the floor), where the wood and the stone of the ground floor stand, the columns, the solar cells. No art and no pattern is drawn on it: what is really there is made by Anishinābe artists and is not ours to invent.
 */
import { grown } from "./classic.ts";
import { against, draped, facing, level, pieces, range, rounded, upright } from "./shell.ts";

export const FLOOR = 63,
  SOFFIT = 6.2,
  TOP = 20.2;
const FOOT = 60.4,
  D = [0.503, 0.864],
  N = [0.864, -0.503],
  O = [-1024, -590],
  AT = 39;
const STONE = [0.5, 0.46, 0.385],
  FIN = [0.17, 0.125, 0.085],
  WOOD = [0.5, 0.285, 0.14],
  EDGE = [0.56, 0.36, 0.2],
  PILLAR = [0.6, 0.58, 0.53],
  CELL = [0.014, 0.022, 0.045];
const fix = (p) => p.map((v) => +v.toFixed(2));
/** s: metres north-east along Albert Street from the south-west end; w: metres towards the street. */
export const along = (s, w) => [O[0] + D[0] * (s - AT) + N[0] * w, O[1] + D[1] * (s - AT) + N[1] * w];
const back = ([x, y]) => [(x - O[0]) * D[0] + (y - O[1]) * D[1] + AT, (x - O[0]) * N[0] + (y - O[1]) * N[1]];
const SOUTH = [
    [-1080.3, -596.9],
    [-1044.3, -616.1],
    [-1028.2, -598.9],
    [-1026, -593.5],
    [-1068.2, -568.9],
  ],
  NORTH = [
    [-1022, -586.5],
    [-1008.2, -566.5],
    [-1002.8, -549.5],
    [-995.4, -543.2],
    [-990.2, -523.1],
    [-1037.7, -497.6],
    [-1043.7, -511.7],
    [-1050.3, -520.3],
    [-1051.2, -529.4],
    [-1065, -561.5],
  ];
const WHOLE = [...SOUTH.slice(0, 3), ...NORTH.slice(0, 9)],
  HALVES = [rounded(SOUTH, [3, 3, 9, 7, 4]), rounded(NORTH, [7, 9, 9, 6, 3.5, 3.5, 8, 6, 6, 4])],
  GROUND = rounded(grown(WHOLE, -3.4), 4);
/** Height of the roof over the floor: ridges and valleys that cross the building a little askew. */
const RIDGES = [
  [-4, 28.6],
  [6, 28.2],
  [38, 24.4],
  [53, 28.4],
  [87, 24],
  [98, 26.2],
  [118, 24.2],
];
export const roofAt = (s, w) => {
  const t = s + 0.16 * (w + 24),
    k = Math.max(
      1,
      Math.min(RIDGES.length - 1, RIDGES.findIndex(([at]) => at >= t) + (t > RIDGES.at(-1)[0] ? RIDGES.length : 0)),
    ),
    [a, b] = [RIDGES[k - 1], RIDGES[k]],
    q = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
  return a[1] + (b[1] - a[1]) * (0.6 * q + 0.4 * (0.5 - 0.5 * Math.cos(Math.PI * q)));
};
const roof = (x, y) => FLOOR + roofAt(...back([x, y]));
const EAVES = rounded(grown(WHOLE, 2.6), 4).map(back);
/** How wide the roof is at s: from its back to its street side. */
const span = (s) => {
  const w = EAVES.flatMap((a, k) => {
    const b = EAVES[(k + 1) % EAVES.length];
    return (a[0] - s) * (b[0] - s) <= 0 && a[0] !== b[0] ? [a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0])] : [];
  });
  return [Math.min(...w), Math.max(...w)];
};
/** What the ground floor is made of, along the street. */
const made = (x, y) => {
  const [s, w] = back([x, y]),
    t = w > -24 ? s : s + 7;
  return t < 14 || (t > 27 && t < 47) || (t > 66 && t < 77) || t > 103
    ? "glass"
    : (t >= 47 && t < 57) || (t > 90 && t < 97)
      ? "stone"
      : "wood";
};
const PILLARS = [
  [4.5, -4],
  [47, -1.4],
  [50.4, -1.2],
  [97, -1.8],
  [100.2, -2],
  [8, -42.5],
  [40, -47.5],
  [72, -51.5],
  [104, -54],
].map(([s, w]) => fix(along(s, w)));

export const ADISOKE_WALLS = [against(GROUND).map(fix)];
export const ADISOKE_EDGES = PILLARS.flatMap(([x, y]) =>
  [
    [-0.6, -0.6, 0.6, -0.6],
    [0.6, -0.6, 0.6, 0.6],
    [0.6, 0.6, -0.6, 0.6],
    [-0.6, 0.6, -0.6, -0.6],
  ].flatMap(([a, b, c, d]) => [...fix([x + a, y + b, x + c, y + d]), 0.01, SOFFIT + 3, FOOT, -1]),
);
export const ADISOKE_CLEARS = [8, 28, 48, 68, 88, 108].flatMap((s) =>
  [-10, -28, -46].map((w) => [...fix(along(s, w)), 15]),
);

export const adisoke = (s, _x, _y, fine) => {
  const n = fine ? 5 : 2,
    thin = (ring) => (fine ? ring : ring.filter((_, k) => k % 3 !== 1)),
    whole = thin(rounded(WHOLE, [3, 3, 6, 9, 9, 9, 6, 3.5, 3.5, 8, 6, 6], n)),
    z = (h) => FLOOR + h;
  const shelf = (ring, a, b, h, look, tone, under) => {
    const [p, q] = [grown(ring, a), grown(ring, b)];
    for (const k of range(ring.length)) {
      const j = (k + 1) % ring.length;
      facing(
        s,
        [p[k], p[j], q[j], q[k]].map((v) => [...v, z(h)]),
        [0, 0, under ? -1 : 1],
        look,
        tone,
      );
    }
  };
  /** The ground floor, piece by piece, under a wooden canopy that goes all round. */
  const low = against(GROUND),
    line = pieces([...low, low[0]], fine ? 1.5 : 5),
    runs = line.slice(1).reduce((out, b, k) => {
      const a = line[k],
        what = made((a[0] + b[0]) / 2, (a[1] + b[1]) / 2),
        last = out.at(-1);
      if (last?.what === what) last.line.push(b);
      else out.push({ what, line: [a, b] });
      return out;
    }, []);
  for (const { what, line: l } of runs) {
    if (what === "glass") {
      upright(s, l, FLOOR, z(SOFFIT), "curtain:7", undefined, { sheet: SOFFIT });
      upright(s, l, FOOT, FLOOR, "ashlar", STONE);
    } else upright(s, l, FOOT, z(SOFFIT), what === "wood" ? "boards" : "ashlar", what === "wood" ? WOOD : STONE);
  }
  const eave = grown(whole, 1.3),
    lip = grown(whole, 0.7);
  level(s, lip, z(SOFFIT), "boards", WOOD, { under: true });
  for (const k of range(whole.length)) {
    const j = (k + 1) % whole.length;
    for (const [p, a, q, b] of [
      [lip, SOFFIT, eave, SOFFIT + 0.35],
      [eave, SOFFIT + 0.35, eave, SOFFIT + 0.75],
    ]) {
      const m = [eave[j][1] - eave[k][1], eave[k][0] - eave[j][0], a === SOFFIT ? -4 : 0];
      facing(
        s,
        [
          [...p[k], z(a)],
          [...p[j], z(a)],
          [...q[j], z(b)],
          [...q[k], z(b)],
        ],
        m,
        "boards",
        EDGE,
      );
    }
  }
  level(s, eave, z(SOFFIT + 0.75), "concrete", STONE);
  for (const [x, y] of PILLARS)
    upright(
      s,
      range(fine ? 12 : 6).map((k, _, l) => {
        const t = (k / l.length) * Math.PI * 2;
        return [x + Math.cos(t) * 0.55, y + Math.sin(t) * 0.55];
      }),
      FOOT,
      z(SOFFIT),
      "plaster",
      PILLAR,
      { closed: true },
    );
  /** The three storeys of stone and windows in two halves. */
  for (const half of HALVES.map(thin)) {
    upright(s, half, z(SOFFIT + 0.7), z(TOP), "curtain:7", undefined, { closed: true, sheet: TOP - SOFFIT });
    for (const [a, b] of [
      [6.9, 7.8],
      [9.6, 12.2],
      [14, 16.6],
      [18.4, TOP + 0.5],
    ]) {
      upright(s, grown(half, 0.4), z(a), z(b), "ashlar", STONE, { closed: true });
      shelf(half, 0, 0.4, b, "concrete", STONE, false);
      shelf(half, 0, 0.4, a, "concrete", STONE, true);
      if (fine)
        for (const h of b - a > 2 ? [a, a + (b - a) * 0.36, b - 0.12] : [a, b - 0.12]) {
          upright(s, grown(half, 0.8), z(h), z(h + 0.13), "bronze", FIN, { closed: true });
          shelf(half, 0.4, 0.8, h + 0.13, "bronze", FIN, false);
          shelf(half, 0.4, 0.8, h, "bronze", FIN, true);
        }
    }
    level(s, half, z(TOP), "terrace", undefined);
  }
  /** The joint of glass, with the bridges from half to half. */
  const cut = (w) => [along(33.5, w), along(45.5, w)];
  for (const [l, toward] of [
    [cut(-5.6), false],
    [cut(-43.5), true],
  ]) {
    upright(s, l, z(SOFFIT + 0.7), z(TOP), "curtain:7", undefined, { sheet: TOP - SOFFIT, back: toward });
    for (const h of [10.4, 14.8]) s.bar([...l[0], z(h)], [...l[1], z(h)], 1.6, "boards", [0, 0, 1], 0.7, WOOD);
  }
  /** The storey of glass on top and the struts of timber before it. */
  const crown = grown(whole, -1.2),
    glazed = pieces([...crown, crown[0]], 6);
  upright(s, glazed, z(TOP), (x, y) => roof(x, y) - 0.7, "curtain:7", undefined, { sheet: 8.5 });
  if (fine) {
    const posts = pieces([...grown(whole, -1.05), grown(whole, -1.05)[0]], 4.2);
    for (const k of range(posts.length - 1)) {
      const [a, b] = [posts[k], posts[k + 1]];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 2)
        for (const [p, q] of [
          [a, b],
          [b, a],
        ]) {
          const m = [0, 1].map((i) => p[i] + (q[i] - p[i]) * 0.5);
          s.bar([...m, z(TOP + 0.4)], [...p, roof(...p) - 0.8], 0.2, "boards", [0, 0, 1], 0.2, EDGE);
        }
    }
  }
  /** The roof: one skin over ridges and valleys, wood below and at its edge, grass on it. */
  const [from, to] = [Math.min(...EAVES.map((p) => p[0])) + 0.02, Math.max(...EAVES.map((p) => p[0])) - 0.02],
    many = fine ? 52 : 18,
    net = (h, cols) =>
      range(many + 1).map((r) => {
        const at = from + ((to - from) * r) / many,
          [a, b] = span(at);
        return cols(a, b).map((w) => [...along(at, w), z(roofAt(at, w)) + h]);
      });
  const rim = (a, b) => Math.min(1.7, (b - a) / 3),
    sides = [(a, b) => [a, a + rim(a, b)], (a, b) => [b - rim(a, b), b]],
    mid = (a, b) => range(6).map((k) => a + rim(a, b) + ((b - a - 2 * rim(a, b)) * k) / 5);
  for (const side of sides) draped(s, net(0, side), "boards", EDGE);
  draped(s, net(0, mid), "grass", undefined);
  draped(
    s,
    net(-0.95, (a, b) => range(4).map((k) => b + ((a - b) * k) / 3)),
    "boards",
    WOOD,
  );
  const [over, below] = [net(0, (a, b) => [a, b]), net(-0.95, (a, b) => [a, b])],
    fascia = (p, q, m) =>
      facing(s, [below[p[0]][p[1]], below[q[0]][q[1]], over[q[0]][q[1]], over[p[0]][p[1]]], m, "boards", EDGE);
  for (const r of range(many)) {
    fascia([r, 1], [r + 1, 1], [...N, 0]);
    fascia([r, 0], [r + 1, 0], [-N[0], -N[1], 0]);
  }
  fascia([0, 0], [0, 1], [-D[0], -D[1], 0]);
  fascia([many, 0], [many, 1], [...D, 0]);
  if (fine)
    for (const [a, b] of [
      [10, 32],
      [57, 83],
    ])
      for (const w of [-14, -19, -24, -29, -34])
        for (let u = a; u < b; u += 4.4) {
          const p = along(u, w),
            q = along(u + 4, w);
          s.bar(
            [...p, z(roofAt(u, w)) + 0.5],
            [...q, z(roofAt(u + 4, w)) + 0.5],
            1.9,
            "steel",
            [N[0] * 0.3, N[1] * 0.3, 1],
            0.08,
            CELL,
          );
        }
};
