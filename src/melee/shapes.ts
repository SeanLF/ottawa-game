import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import type { BladeId } from "./blades.ts";
import { EDGE, EDGED, SHINES } from "./edge.ts";

export const toned = (g: THREE.BufferGeometry, tone: number, shine = 0): THREE.BufferGeometry => {
  const c = new THREE.Color(tone),
    n = g.getAttribute("position").count,
    bare = g.index ? g.toNonIndexed() : g,
    many = bare.getAttribute("position").count;
  bare.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(Array.from({ length: Math.max(n, many) }, () => [c.r, c.g, c.b]).flat(), 3),
  );
  bare.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(Array.from({ length: Math.max(n, many) }, () => [0, shine]).flat(), 2),
  );
  return bare;
};
export const turned = (line: [r: number, y: number][], tone: number, sides = 20, shine = 0) =>
  toned(
    new THREE.LatheGeometry(
      line.map(([r, y]) => new THREE.Vector2(r, y)),
      sides,
    ),
    tone,
    shine,
  );
/** A flat piece cut along an outline seen from the side, `ahead` and `high` in metres, with its edges broken. `round` draws the outline as one soft line. */
export const plate = (
  line: [ahead: number, high: number][],
  thick: number,
  tone: number,
  { shine = 0, edge = 0.002, round = false }: { shine?: number; edge?: number; round?: boolean } = {},
): THREE.BufferGeometry => {
  const at = line.map(([z, y]) => new THREE.Vector2(z, y)),
    form = round
      ? new THREE.Shape(new THREE.SplineCurve([...at, at[0]]).getPoints(line.length * 6).slice(0, -1))
      : new THREE.Shape(at);
  const cut = new THREE.ExtrudeGeometry(form, {
    depth: thick - edge * 2,
    bevelEnabled: true,
    bevelThickness: edge,
    bevelSize: edge,
    bevelOffset: -edge,
    bevelSegments: round ? 3 : 1,
  })
    .translate(0, 0, edge - thick / 2)
    .rotateY(-Math.PI / 2);
  return toned(round ? toCreasedNormals(cut, 0.8) : cut, tone, shine);
};
/** Ground thinner towards an edge that lies ahead: at `to` only that share of its thickness is left. */
const ground = (g: THREE.BufferGeometry, from: number, to: number, left: number): THREE.BufferGeometry => {
  const p = g.getAttribute("position");
  for (let k = 0; k < p.count; k += 1)
    p.setX(k, p.getX(k) * (1 - (1 - left) * THREE.MathUtils.clamp((p.getZ(k) - from) / (to - from), 0, 1)));
  g.computeVertexNormals();
  return g;
};
const ASH = 0xb98a55,
  BURNT = 0x6d4426,
  TAPE = 0x2a2624,
  LEATHER = 0x4a2d1c,
  BRASS = 0xb08a3e,
  STEEL = 0xc9ced2,
  IRON = 0x5d6266,
  HICKORY = 0xa9793f;
/** The bat of ash wood with a taped handle. As with the rackets the end of the handle is at the origin and the head up. */
const bat = (): THREE.BufferGeometry =>
  mergeGeometries([
    turned(
      [
        [0, -0.012],
        [0.022, -0.01],
        [0.025, 0],
        [0.022, 0.012],
        [0.0135, 0.02],
      ],
      BURNT,
    ),
    turned(
      [
        [0.0145, 0.02],
        [0.0152, 0.05],
        [0.0148, 0.1],
        [0.0154, 0.15],
        [0.0148, 0.2],
        [0.0155, 0.27],
      ],
      TAPE,
    ),
    turned(
      [
        [0.0135, 0.27],
        [0.0155, 0.34],
        [0.021, 0.44],
        [0.0285, 0.54],
        [0.0325, 0.63],
        [0.0335, 0.72],
      ],
      ASH,
      24,
    ),
    turned(
      [
        [0.0337, 0.72],
        [0.0337, 0.735],
      ],
      BURNT,
      24,
    ),
    turned(
      [
        [0.0335, 0.735],
        [0.0325, 0.8],
        [0.029, 0.832],
        [0.02, 0.846],
        [0, 0.85],
      ],
      ASH,
      24,
    ),
  ]);
/** A plain straight sword: one long blade with a flat groove, a cross guard and a round pommel. */
const sword = (): THREE.BufferGeometry => {
  const wide = 0.024,
    thick = 0.0042,
    foot = 0.205,
    tip = 0.98,
    point = 0.89,
    at: number[] = [],
    ring = (y: number, w: number, d: number): [number, number, number][] => [
      [-w, y, 0],
      [-w * 0.28, y, d],
      [w * 0.28, y, d],
      [w, y, 0],
      [w * 0.28, y, -d],
      [-w * 0.28, y, -d],
    ];
  const rings = [
    ring(foot, wide, thick),
    ring(0.6, wide * 0.92, thick * 0.9),
    ring(point, wide * 0.8, thick * 0.7),
    ring(0.945, wide * 0.42, thick * 0.45),
    ring(tip, 0.0006, 0.0004),
  ];
  for (let k = 0; k + 1 < rings.length; k += 1)
    for (let q = 0; q < 6; q += 1) {
      const [a, b, c, d] = [rings[k][q], rings[k][(q + 1) % 6], rings[k + 1][(q + 1) % 6], rings[k + 1][q]];
      at.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  const blade = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  blade.computeVertexNormals();
  const guard = new THREE.CapsuleGeometry(0.0085, 0.15, 4, 10).rotateZ(Math.PI / 2).translate(0, 0.198, 0),
    wrap = Array.from({ length: 9 }, (_, k): [number, number] => [k % 2 ? 0.0148 : 0.0134, 0.035 + k * 0.0185]);
  return mergeGeometries([
    toned(blade, STEEL, 1),
    toned(guard, BRASS, 0.8),
    turned([[0, 0.03], ...wrap, [0.012, 0.19]], LEATHER, 14),
    toned(new THREE.SphereGeometry(0.0215, 14, 10).scale(1, 0.85, 0.75).translate(0, 0.016, 0), BRASS, 0.8),
  ]).rotateY(Math.PI / 2);
};
/** The axe a logger fells with: one bit, a flat poll behind it, and a long handle of hickory with a swell at its end. The edge goes ahead in both swings. */
const axe = (): THREE.BufferGeometry =>
  mergeGeometries([
    plate(
      [
        [-0.012, -0.015],
        [0.02, -0.012],
        [0.017, 0.05],
        [0.014, 0.2],
        [0.02, 0.4],
        [0.017, 0.62],
        [0.016, 0.83],
        [-0.014, 0.83],
        [-0.015, 0.62],
        [-0.009, 0.4],
        [-0.018, 0.2],
        [-0.016, 0.05],
      ],
      0.024,
      HICKORY,
      { edge: 0.009, round: true },
    ),
    ground(
      plate(
        [
          [-0.052, 0.752],
          [0.022, 0.75],
          [0.075, 0.732],
          [0.112, 0.706],
          [0.122, 0.765],
          [0.112, 0.826],
          [0.072, 0.81],
          [0.022, 0.802],
          [-0.052, 0.8],
        ],
        0.034,
        IRON,
        { shine: 0.8, edge: 0.004 },
      ),
      0.02,
      0.13,
      0.12,
    ),
    ground(
      plate(
        [
          [0.09, 0.722],
          [0.116, 0.7],
          [0.13, 0.765],
          [0.116, 0.832],
          [0.09, 0.817],
        ],
        0.0365,
        STEEL,
        { shine: 1, edge: 0.001 },
      ),
      0.02,
      0.13,
      0.06,
    ),
  ]);
/** The pole of a log driver: spruce as long as he is, an iron socket, a spike and a hook beside it. His hands lie a little above its end. */
const pike = (): THREE.BufferGeometry =>
  mergeGeometries([
    turned(
      [
        [0, -0.32],
        [0.014, -0.318],
        [0.0165, -0.3],
        [0.0175, 0.2],
        [0.0165, 0.9],
        [0.0145, 1.42],
      ],
      ASH,
      14,
    ),
    turned(
      [
        [0.0148, 1.36],
        [0.0185, 1.362],
        [0.018, 1.42],
        [0.0125, 1.5],
        [0.0065, 1.54],
        [0.0045, 1.6],
        [0, 1.66],
      ],
      IRON,
      14,
      0.8,
    ),
    toned(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          [
            [0.004, 1.47],
            [0.04, 1.515],
            [0.072, 1.5],
            [0.082, 1.45],
            [0.076, 1.415],
          ].map(([z, y]) => new THREE.Vector3(0, y, z)),
        ),
        14,
        0.0055,
        7,
      ),
      IRON,
      0.8,
    ),
  ]);
/** A garden spade: a steel blade, a socket that is riveted on, an ash handle and a grip across its end. He hits with the flat of it. */
const spade = (): THREE.BufferGeometry => {
  const blade = plate(
      [
        [-0.088, 0.985],
        [0, 1.012],
        [0.088, 0.985],
        [0.094, 0.79],
        [0.09, 0.735],
        [0.03, 0.725],
        [0, 0.72],
        [-0.03, 0.725],
        [-0.09, 0.735],
        [-0.094, 0.79],
      ],
      0.004,
      STEEL,
      { shine: 1, edge: 0.001 },
    ),
    p = blade.getAttribute("position");
  for (let k = 0; k < p.count; k += 1) p.setX(k, p.getX(k) + (p.getZ(k) / 0.094) ** 2 * 0.012);
  blade.computeVertexNormals();
  return mergeGeometries([
    ...[
      blade,
      plate(
        [
          [-0.092, 0.722],
          [-0.022, 0.722],
          [-0.022, 0.732],
          [-0.092, 0.732],
        ],
        0.016,
        IRON,
        { shine: 0.8 },
      ),
      plate(
        [
          [0.022, 0.722],
          [0.092, 0.722],
          [0.092, 0.732],
          [0.022, 0.732],
        ],
        0.016,
        IRON,
        { shine: 0.8 },
      ),
    ].map((g) => g.rotateY(Math.PI / 2)),
    turned(
      [
        [0.004, 0.83],
        [0.011, 0.79],
        [0.0205, 0.72],
        [0.0205, 0.52],
        [0.0185, 0.518],
      ],
      IRON,
      16,
      0.8,
    ),
    turned(
      [
        [0.0165, 0.03],
        [0.0165, 0.1],
        [0.018, 0.3],
        [0.0175, 0.52],
      ],
      ASH,
      16,
    ),
    toned(new THREE.CapsuleGeometry(0.0155, 0.09, 4, 12).rotateZ(Math.PI / 2).translate(0, 0.016, 0), BURNT),
    ...[0.57, 0.67].map((y) => toned(new THREE.SphereGeometry(0.0055, 8, 5).translate(0.0195, y, 0), STEEL, 1)),
  ]);
};
/** A straight dark blade whose edge is a line of light, with a second one along its side. */
const glow = (): THREE.BufferGeometry => {
  const DARK = 0x2a2f34,
    GRIP = 0x1d2023,
    UNLIT = 0x040506,
    line = (at: [number, number][], thick: number): THREE.BufferGeometry =>
      plate(at, thick, UNLIT, { shine: EDGE, edge: 0.0005 }),
    wrap = Array.from({ length: 11 }, (_, k): [number, number] => [k % 2 ? 0.0146 : 0.0132, 0.034 + k * 0.0145]);
  return mergeGeometries([
    plate(
      [
        [-0.018, 0.205],
        [0.012, 0.205],
        [0.012, 0.93],
        [-0.004, 0.984],
        [-0.018, 0.95],
      ],
      0.0056,
      DARK,
      { shine: 0.9, edge: 0.0016 },
    ),
    line(
      [
        [0.011, 0.212],
        [0.0175, 0.22],
        [0.0175, 0.93],
        [-0.002, 0.996],
        [-0.006, 0.985],
        [0.011, 0.93],
      ],
      0.0034,
    ),
    line(
      [
        [-0.0075, 0.235],
        [-0.0025, 0.235],
        [-0.0025, 0.84],
        [-0.0075, 0.855],
      ],
      0.0064,
    ),
    line(
      [
        [-0.0195, 0.215],
        [-0.0178, 0.215],
        [-0.0178, 0.945],
        [-0.0195, 0.94],
      ],
      0.0028,
    ),
    turned(
      [
        [0.015, 0.0238],
        [0.0174, 0.0244],
        [0.0174, 0.0274],
        [0.0145, 0.028],
      ],
      UNLIT,
      18,
      EDGE,
    ),
    plate(
      [
        [-0.034, 0.19],
        [0.034, 0.19],
        [0.042, 0.199],
        [0.034, 0.207],
        [-0.034, 0.207],
        [-0.04, 0.199],
      ],
      0.024,
      DARK,
      { shine: 0.9, edge: 0.003 },
    ),
    turned([[0, 0.028], ...wrap, [0.0125, 0.192]], GRIP, 14),
    turned(
      [
        [0.0128, 0.183],
        [0.0152, 0.184],
        [0.0152, 0.187],
        [0.0128, 0.188],
      ],
      UNLIT,
      18,
      EDGE,
    ),
    turned(
      [
        [0, 0.004],
        [0.013, 0.006],
        [0.0165, 0.012],
        [0.0165, 0.024],
        [0.0125, 0.031],
      ],
      DARK,
      18,
      0.9,
    ),
  ]);
};
/** The lance of the Musical Ride: a pole of male bamboo with its knots, a steel point and shoe, a loop of leather, and a pennon with two tails, red over white. */
const lance = (): THREE.BufferGeometry => {
  const POLE = 0xc9a05c,
    KNOT = 0x9a7238,
    RED = 0xb3202b,
    WHITE = 0xf3efe6,
    foot = -0.62,
    top = 1.94,
    knots = Array.from({ length: 9 }, (_, k): number => foot + 0.2 + k * 0.27);
  const cloth = (low: number, high: number, tone: number): THREE.BufferGeometry => {
    const n = 10,
      at: number[] = [],
      long = 0.62,
      mid = (low + high) / 2,
      wave = (u: number): number => Math.sin(u * 7) * 0.035 * u,
      edge = (u: number, side: number): number => {
        const inner = tone === RED ? low : high;
        return tone === RED ? (side ? high - 0.03 * u : inner + 0 * mid) : side ? inner : low + 0.03 * u;
      };
    for (let k = 0; k < n; k += 1) {
      const [a, b] = [k / n, (k + 1) / n],
        cut = (u: number): number => (Math.max(0, u - 0.62) / 0.38) * (high - low) * 0.86,
        lo = (u: number): number => edge(u, 0) + (tone === RED ? cut(u) : 0),
        hi = (u: number): number => edge(u, 1) - (tone === RED ? 0 : cut(u));
      const p = (u: number, y: number): [number, number, number] => [wave(u), y, -0.014 - u * long];
      at.push(...p(a, lo(a)), ...p(b, lo(b)), ...p(b, hi(b)), ...p(a, lo(a)), ...p(b, hi(b)), ...p(a, hi(a)));
    }
    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.computeVertexNormals();
    return toned(g, tone);
  };
  return mergeGeometries([
    turned(
      [
        [0, foot - 0.09],
        [0.008, foot - 0.08],
        [0.016, foot],
        [0.0165, foot + 0.06],
      ],
      STEEL,
      14,
      0.8,
    ),
    turned(
      [
        [0.0158, foot + 0.05],
        ...knots.flatMap((y): [number, number][] => [
          [0.0158, y - 0.012],
          [0.0178, y],
          [0.0158, y + 0.012],
        ]),
        [0.0135, top - 0.02],
      ],
      POLE,
      14,
    ),
    ...knots.map((y) =>
      turned(
        [
          [0.0181, y - 0.004],
          [0.0184, y],
          [0.0181, y + 0.004],
        ],
        KNOT,
        14,
      ),
    ),
    turned(
      [
        [0.0172, -0.1],
        [0.0184, -0.09],
        [0.0184, 0.09],
        [0.0172, 0.1],
      ],
      LEATHER,
      14,
    ),
    turned(
      [
        [0.0142, top - 0.05],
        [0.0165, top - 0.03],
        [0.0155, top + 0.03],
        [0.008, top + 0.09],
        [0.0095, top + 0.12],
        [0, top + 0.27],
      ],
      STEEL,
      14,
      1,
    ),
    cloth(1.62, 1.77, WHITE),
    cloth(1.77, 1.92, RED),
  ]);
};
export const shapes: Record<BladeId, () => THREE.BufferGeometry> = { bat, sword, axe, pike, spade, glow, lance };
/** Wood and steel in one material: `uv.y` says how much of it is metal, and 2 that it shines. */
export const stuff = (): THREE.MeshStandardMaterial =>
  Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }), {
    customProgramCacheKey: () => "blade",
    onBeforeCompile: (s: THREE.WebGLProgramParametersWithUniforms) => {
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying float vSteel;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSteel = uv.y;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying float vSteel;${EDGED}`)
        .replace("#include <color_fragment>", "#include <color_fragment>\nploughed = 1.0;")
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, 0.24, min(vSteel, 1.0));")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = 0.75 * min(vSteel, 1.0);")
        .replace("#include <emissivemap_fragment>", SHINES);
    },
  });
