import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const BLACK = 0x17191b,
  STEEL = 0x4a5156,
  SHELL = 0x2b3135,
  LENS = 0xf0a63c,
  PAINT = 0xffffff,
  BLUE = 0x163c70,
  VOID = 0x050505;
const toned = (g: THREE.BufferGeometry, tone: number): THREE.BufferGeometry => {
  const own = g.index ? g.toNonIndexed() : g,
    c = new THREE.Color(tone),
    n = own.getAttribute("position").count;
  own.deleteAttribute("uv");
  own.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3),
  );
  return own;
};
type Line = readonly (readonly [number, number])[];
const milled = (side: Line, wide: number, tone: number, edge = 0.0025): THREE.BufferGeometry =>
  toned(
    new THREE.ExtrudeGeometry(new THREE.Shape(side.map(([z, y]) => new THREE.Vector2(z, y))), {
      depth: wide - edge * 2,
      bevelEnabled: true,
      bevelThickness: edge,
      bevelSize: edge,
      bevelOffset: -edge,
      bevelSegments: 3,
      curveSegments: 10,
    })
      .translate(0, 0, edge - wide / 2)
      .rotateY(-Math.PI / 2),
    tone,
  );
const lathed = (side: Line, tone: number, sides = 28): THREE.BufferGeometry =>
  toned(
    new THREE.LatheGeometry(
      side.map(([r, z]) => new THREE.Vector2(r, z)),
      sides,
    ).rotateX(Math.PI / 2),
    tone,
  );
const hose = (
  line: readonly (readonly [number, number, number])[],
  thick: number,
  tone: number,
): THREE.BufferGeometry =>
  toned(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(line.map((p) => new THREE.Vector3(...p))),
      line.length * 8,
      thick,
      10,
    ),
    tone,
  );
const knob = (r: number, wide: number, y: number, z: number, tone: number): THREE.BufferGeometry =>
  toned(new THREE.CylinderGeometry(r, r, wide, 18).rotateZ(Math.PI / 2).translate(0, y, z), tone);
const body = (): THREE.BufferGeometry[] => [
  milled(
    [
      [-0.075, 0.03],
      [-0.07, 0.074],
      [-0.052, 0.086],
      [0.115, 0.086],
      [0.16, 0.074],
      [0.182, 0.07],
      [0.182, 0.032],
      [0.13, 0.022],
      [0.09, 0.012],
      [-0.055, 0.012],
    ],
    0.036,
    BLUE,
    0.004,
  ),
  milled(
    [
      [-0.03, 0.05],
      [-0.024, 0.066],
      [0.09, 0.066],
      [0.12, 0.05],
      [0.09, 0.036],
      [-0.02, 0.036],
    ],
    0.0395,
    BLACK,
    0.0015,
  ),
  ...Array.from({ length: 9 }, (_, k) =>
    milled(
      [
        [-0.05 + k * 0.021, 0.084],
        [-0.05 + k * 0.021, 0.094],
        [-0.037 + k * 0.021, 0.094],
        [-0.037 + k * 0.021, 0.084],
      ],
      0.02,
      BLACK,
      0.001,
    ),
  ),
  ...[-0.045, 0.1, 0.15].map((z) => knob(0.0045, 0.0385, 0.03 + (z > 0.12 ? 0.012 : 0), z, STEEL)),
  lathed(
    [
      [0, -0.094],
      [0.011, -0.094],
      [0.013, -0.09],
      [0.013, -0.07],
    ],
    STEEL,
  ).translate(0, 0.054, 0),
];
const barrel = (): THREE.BufferGeometry[] => [
  lathed(
    [
      [0.0165, 0.178],
      [0.0165, 0.2],
      [0.0145, 0.204],
      [0.0145, 0.29],
      [0.0125, 0.296],
      [0.0118, 0.452],
      [0.0145, 0.458],
      [0.0145, 0.49],
      [0.013, 0.495],
      [0.0088, 0.495],
      [0.0088, 0.44],
      [0, 0.44],
    ],
    BLACK,
  ).translate(0, 0.052, 0),
  ...[0.186, 0.192].map((z) => toned(new THREE.TorusGeometry(0.0167, 0.0012, 8, 28).translate(0, 0.052, z), STEEL)),
  ...Array.from({ length: 6 }, (_, k) => knob(0.0028, 0.0245, 0.052, 0.335 + k * 0.018, VOID)),
];
const grips = (): THREE.BufferGeometry[] => [
  milled(
    [
      [-0.038, 0.014],
      [0.012, 0.014],
      [0.006, -0.02],
      [0.002, -0.05],
      [-0.008, -0.094],
      [-0.012, -0.1],
      [-0.052, -0.1],
      [-0.054, -0.09],
      [-0.044, -0.04],
      [-0.048, -0.006],
    ],
    0.03,
    BLACK,
    0.007,
  ),
  hose(
    [
      [0, 0.012, 0.074],
      [0, -0.018, 0.072],
      [0, -0.034, 0.05],
      [0, -0.036, 0.02],
      [0, -0.03, 0.002],
    ],
    0.0032,
    BLUE,
  ),
  milled(
    [
      [0.026, 0.014],
      [0.034, 0.014],
      [0.03, -0.004],
      [0.036, -0.024],
      [0.031, -0.026],
      [0.023, -0.004],
    ],
    0.009,
    STEEL,
    0.0015,
  ),
  lathed(
    [
      [0, -0.082],
      [0.013, -0.082],
      [0.016, -0.076],
      [0.016, -0.06],
      [0.0135, -0.056],
      [0.0135, -0.012],
      [0.016, -0.008],
      [0.016, 0.012],
      [0.012, 0.034],
      [0, 0.034],
    ],
    BLACK,
  )
    .rotateX(-Math.PI / 2)
    .translate(0, 0, 0.162),
  ...[-0.02, -0.03, -0.04, -0.05].map((y) =>
    toned(new THREE.TorusGeometry(0.0138, 0.0012, 8, 24).rotateX(Math.PI / 2).translate(0, y, 0.162), SHELL),
  ),
  hose(
    [
      [0, -0.108, 0],
      [0.014, -0.112, 0.05],
      [0.018, -0.1, 0.11],
      [0.012, -0.075, 0.15],
      [0, -0.068, 0.162],
    ],
    0.0034,
    BLACK,
  ),
];
const air = (): THREE.BufferGeometry[] => [
  milled(
    [
      [-0.06, -0.122],
      [-0.06, -0.099],
      [0.004, -0.099],
      [0.008, -0.106],
      [0.004, -0.122],
    ],
    0.026,
    STEEL,
  ),
  ...[
    lathed(
      [
        [0, 0],
        [0.03, 0.004],
        [0.041, 0.018],
        [0.044, 0.04],
        [0.044, 0.135],
        [0.041, 0.155],
        [0.028, 0.17],
        [0.014, 0.176],
      ],
      SHELL,
      36,
    ),
    lathed(
      [
        [0.0443, 0.06],
        [0.0448, 0.062],
        [0.0448, 0.084],
        [0.0443, 0.086],
      ],
      BLUE,
      36,
    ),
    lathed(
      [
        [0.014, 0.172],
        [0.017, 0.176],
        [0.017, 0.19],
        [0.011, 0.194],
        [0.011, 0.212],
        [0, 0.212],
      ],
      STEEL,
    ),
  ].map((g) => g.rotateX(-0.2).translate(0, -0.15, -0.235)),
];
const HOPPER: readonly [number, number, number] = [-0.088, 0.098, 0.045];
const hopper = (): THREE.BufferGeometry[] => {
  const shell = (grow: number, from: number, long: number, tone: number): THREE.BufferGeometry =>
    toned(
      new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, from, long)
        .scale(0.046 * grow, 0.046 * grow, 0.1 * grow)
        .translate(...HOPPER),
      tone,
    );
  return [
    shell(1, Math.PI / 2, Math.PI / 2, BLACK),
    shell(0.985, 0, Math.PI / 2, SHELL),
    toned(
      new THREE.TorusGeometry(1, 0.03, 8, 40)
        .rotateX(Math.PI / 2)
        .scale(0.0465, 0.07, 0.101)
        .translate(...HOPPER),
      BLUE,
    ),
    hose(
      [
        [-0.078, 0.066, 0.06],
        [-0.062, 0.05, 0.06],
        [-0.04, 0.046, 0.06],
        [-0.012, 0.05, 0.06],
      ],
      0.0145,
      BLACK,
    ),
    toned(new THREE.TorusGeometry(0.0155, 0.003, 10, 24).rotateY(Math.PI / 2).translate(-0.026, 0.047, 0.06), STEEL),
  ];
};
export const marker = (): THREE.BufferGeometry =>
  mergeGeometries([...body(), ...barrel(), ...grips(), ...air(), ...hopper()]);
const band = (r: number, from: number, to: number, half: number, tone: number, bulge = 0): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(r, r, to - from, 22, 4, true, -half, half * 2).translate(0, (from + to) / 2, 0),
    p = g.getAttribute("position");
  for (let k = 0; k < p.count; k += 1) {
    const u = (p.getY(k) - from) / (to - from),
      s = 1 + bulge * Math.sin(Math.PI * u);
    p.setX(k, p.getX(k) * s);
    p.setZ(k, p.getZ(k) * s);
  }
  g.computeVertexNormals();
  return toned(g, tone);
};
export const mask = (): THREE.BufferGeometry =>
  mergeGeometries([
    band(1.2, -0.72, 0.12, 1.32, LENS, 0.07),
    band(1.23, 0.06, 0.2, 1.42, BLACK, 0),
    band(1.24, -0.86, -0.68, 1.42, BLACK, 0),
    band(1.2, -1.75, -0.82, 1.18, SHELL, 0.1),
    band(1.13, -0.42, -0.14, Math.PI, BLACK, 0),
  ]);
export const pellet = (): THREE.BufferGeometry => toned(new THREE.SphereGeometry(1, 8, 6), PAINT);
