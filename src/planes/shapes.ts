import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { helis } from "./hull.ts";

type Spot = readonly [x: number, y: number, z: number];
type Ring = readonly [x: number, y: number, tall: number, wide: number, z?: number];
/** What a corner belongs to; the paint in `look.ts` goes by it. */
export const PART = {
  hull: 0,
  coat: 1,
  metal: 2,
  blade: 3,
  gear: 4,
  wing: 5,
  leaf: 6,
  rotor: 7,
  tail: 8,
  sign: 9,
} as const;
export interface Kind {
  body: THREE.BufferGeometry;
  long: number;
  span: number;
  /** Left wing, right wing, tail, top, and the two landing lights. */
  lamps: readonly Spot[];
  /** The row of windows: height, half its height, first and last metre, metres from one to the next. The cockpit begins at `nose`, the painted tail ends at `tail`. */
  row: readonly [number, number, number, number];
  pitch: number;
  nose: readonly [number, number];
  tail: number;
  /** The picture of a downloaded plane, and from which height up its fin takes the coat. */
  skin?: THREE.Texture;
  fin?: number;
  /** A plane with its third wheel at the tail stands nose up: how far, in radians, and how far down its middle comes with that. */
  sits?: readonly [number, number];
  /** A clear canopy, and where the fire comes out of the engines and how wide. */
  glass?: THREE.BufferGeometry;
  fires?: readonly (readonly [x: number, y: number, z: number, r: number])[];
  /** A helicopter: its two paints. */
  heli?: { hull: string; coat: string };
}
const parted = (
  g: THREE.BufferGeometry,
  part: number,
  hub: readonly [number, number] = [0, 0],
): THREE.BufferGeometry => {
  const flat = g.index ? g.toNonIndexed() : g,
    n = flat.attributes.position.count;
  for (const name of Object.keys(flat.attributes))
    if (name !== "position" && name !== "normal") flat.deleteAttribute(name);
  flat.setAttribute("part", new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1));
  flat.setAttribute("hub", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => hub).flat(), 2));
  return flat;
};
const SIDES = 14;
export const tube = (rings: readonly Ring[], part: number): THREE.BufferGeometry => {
  const at: number[] = [],
    index: number[] = [];
  for (const [x, y, tall, wide, z = 0] of rings)
    for (let k = 0; k < SIDES; k += 1) {
      const a = (k / SIDES) * Math.PI * 2;
      at.push(x, y + Math.cos(a) * tall, z + Math.sin(a) * wide);
    }
  for (let r = 0; r < rings.length - 1; r += 1)
    for (let k = 0; k < SIDES; k += 1) {
      const a = r * SIDES + k,
        b = r * SIDES + ((k + 1) % SIDES);
      index.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
    }
  const g = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    .setIndex(index);
  g.computeVertexNormals();
  return parted(g, part);
};
/** A wing from its root to its tip, both given by the front edge and the depth; `up` says that it stands like a fin. */
export const wing = (
  root: Spot,
  deep: number,
  tip: Spot,
  tail: number,
  thick: number,
  part: number,
  up = false,
): THREE.BufferGeometry => {
  const cut = ([x, y, z]: Spot, c: number, t: number): number[][] =>
    [
      [0, 0],
      [0.12, 0.7],
      [0.4, 1],
      [1, 0],
      [0.4, -0.6],
      [0.12, -0.5],
    ].map(([a, b]) => (up ? [x - a * c, y, z + b * t] : [x - a * c, y + b * t, z]));
  const a = cut(root, deep, thick),
    b = cut(tip, tail, ((thick * tail) / deep) * 0.8),
    n = a.length,
    index: number[] = [];
  for (let k = 0; k < n; k += 1) {
    const m = (k + 1) % n;
    index.push(k, m, n + k, m, n + m, n + k);
  }
  for (let k = 1; k < n - 1; k += 1) index.push(n, n + k, n + k + 1);
  const g = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b].flat(), 3))
    .setIndex(index);
  return parted(toCreasedNormals(g, 0.7), part);
};
export const both = (make: (side: 1 | -1) => THREE.BufferGeometry): THREE.BufferGeometry[] => [make(1), make(-1)];
const box = (x: number, y: number, z: number, [a, b, c]: Spot, part: number): THREE.BufferGeometry =>
  parted(new THREE.BoxGeometry(a, b, c).translate(x, y, z), part);
const wheel = (x: number, z: number, r: number, wide: number, high: number): THREE.BufferGeometry[] => [
  parted(new THREE.CylinderGeometry(r, r, wide, 10).rotateX(Math.PI / 2).translate(x, r, z), PART.gear),
  box(x, (r + high) / 2, z, [0.18, high - r, 0.18], PART.gear),
];
const airscrew = (x: number, y: number, z: number, r: number, blades: number): THREE.BufferGeometry[] =>
  Array.from({ length: blades }, (_, k) =>
    parted(
      new THREE.BoxGeometry(0.06, r, r * 0.16)
        .translate(0, r / 2, 0)
        .rotateX((k / blades) * Math.PI * 2)
        .translate(x, y, z),
      PART.blade,
      [y, z],
    ),
  );
/** The wings come out mirrored on one side, so both sides are drawn. */
export const joined = (all: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const g = mergeGeometries(all);
  for (const one of all) one.dispose();
  g.computeBoundingSphere();
  return g;
};

const turboprop = (): Kind => ({
  long: 31,
  span: 28.4,
  row: [3.05, 0.17, -8.5, 11.2],
  pitch: 0.79,
  nose: [12.9, 3.05],
  tail: -9,
  lamps: [
    [0.4, 4.45, -14.2],
    [0.4, 4.45, 14.2],
    [-15.5, 3.6, 0],
    [0, 4.6, 0],
    [2.6, 4, -3],
    [2.6, 4, 3],
  ],
  body: joined([
    tube(
      [
        [15.5, 2.35, 0.02, 0.02],
        [15.1, 2.38, 0.5, 0.5],
        [14, 2.5, 0.95, 0.95],
        [12.2, 2.65, 1.28, 1.28],
        [10, 2.7, 1.36, 1.35],
        [-6, 2.7, 1.36, 1.35],
        [-10.5, 3.05, 1.02, 1.02],
        [-14, 3.45, 0.5, 0.5],
        [-15.5, 3.6, 0.02, 0.02],
      ],
      PART.hull,
    ),
    ...both((s) => wing([2.2, 4.1, 0], 3.1, [1.1, 4.45, s * 14.2], 1.5, 0.34, PART.wing)),
    wing([-9.6, 3.9, 0], 4.6, [-13.4, 8.1, 0], 2.7, 0.2, PART.coat, true),
    ...both((s) => wing([-13.2, 8.1, 0], 2.7, [-14, 8.2, s * 4.6], 1.4, 0.16, PART.wing)),
    ...both((s) =>
      tube(
        [
          [4.9, 3.75, 0.05, 0.05, s * 4.4],
          [4.5, 3.75, 0.36, 0.36, s * 4.4],
          [3.4, 3.7, 0.66, 0.6, s * 4.4],
          [-0.5, 3.6, 0.7, 0.62, s * 4.4],
          [-3.2, 3.9, 0.12, 0.12, s * 4.4],
        ],
        PART.coat,
      ),
    ),
    ...both((s) => joined(airscrew(4.45, 3.75, s * 4.4, 2.05, 6))),
    ...wheel(11.6, 0, 0.32, 0.4, 1.6),
    ...both((s) => joined(wheel(-0.6, s * 4.4, 0.52, 0.6, 3.2))),
  ]),
});
/** A plain maple leaf, half of its outline from the stem to the top, one unit high. */
const LEAF: readonly (readonly [number, number])[] = [
  [0.02, -0.5],
  [0.015, -0.21],
  [0.29, -0.25],
  [0.25, -0.14],
  [0.46, 0.04],
  [0.4, 0.07],
  [0.45, 0.24],
  [0.29, 0.2],
  [0.26, 0.27],
  [0.13, 0.12],
  [0.19, 0.4],
  [0.1, 0.35],
  [0, 0.5],
];
export const leaf = (x: number, y: number, z: number, size: number, flat: boolean, turn = 0): THREE.BufferGeometry => {
  const line = [
      ...LEAF,
      ...LEAF.slice(0, -1)
        .reverse()
        .map(([a, b]) => [-a, b] as const),
    ].map(([a, b]) => new THREE.Vector2(a * size, b * size)),
    g = new THREE.ShapeGeometry(new THREE.Shape(line));
  return parted((flat ? g.rotateX(-Math.PI / 2).rotateY(turn) : g).translate(x, y, z), PART.leaf);
};
/** What `make.mjs` made of a downloaded plane: all of it in one mesh with one picture, and a clear canopy if it has one. */
const files = new GLTFLoader(),
  VERSION = 1;
const model = async (
  name: string,
): Promise<{ body: THREE.BufferGeometry; skin: THREE.Texture; glass?: THREE.BufferGeometry }> => {
  const { scene } = await files.loadAsync(`/models/planes/plane-${VERSION}-${name}.glb`),
    mesh = (of: string): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null =>
      (scene.getObjectByName(of) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined) ?? null,
    body = mesh("body"),
    skin = body?.material.map;
  if (!body || !skin) throw new Error(`the plane ${name} has no body or no picture`);
  for (const { geometry: g } of [body, mesh("glass")].filter((m) => m !== null))
    for (const own of ["tint", "part", "hub"]) {
      g.setAttribute(own, g.getAttribute(`_${own}`));
      g.deleteAttribute(`_${own}`);
    }
  skin.anisotropy = 8;
  body.geometry.computeBoundingSphere();
  return { body: body.geometry, skin, glass: mesh("glass")?.geometry };
};
/** Adds parts of our own to a model: they take their tone from `tint`, on the white field of its picture. */
const added = (
  g: THREE.BufferGeometry,
  more: readonly (readonly [THREE.BufferGeometry[], Spot])[],
): THREE.BufferGeometry => {
  const { uv } = g.attributes,
    all = more.flatMap(([list, tint]) =>
      list.map((one) => {
        const n = one.attributes.position.count,
          own = (v: readonly number[]): THREE.Float32BufferAttribute =>
            new THREE.Float32BufferAttribute(Array.from({ length: n }, () => v).flat(), v.length);
        return one
          .setAttribute("uv", own([uv.getX(0), uv.getY(0)]))
          .setAttribute("tint", own(tint))
          .setIndex(Array.from({ length: n }, (_, k) => k));
      }),
    );
  return joined([g, ...all]);
};
/** The left and the right wing tip, and the end of the tail, read off the shape itself. */
const ends = (g: THREE.BufferGeometry): [Spot, Spot, Spot] => {
  const at = g.attributes.position,
    far = (of: (k: number) => number): Spot => {
      let best = 0;
      for (let k = 1; k < at.count; k += 1) if (of(k) > of(best)) best = k;
      return [at.getX(best), at.getY(best), at.getZ(best)];
    };
  return [far((k) => -at.getZ(k)), far((k) => at.getZ(k)), far((k) => -at.getX(k))];
};
const airliner = async (): Promise<Kind> => {
  const m = await model("airliner");
  return {
    ...m,
    long: 36.8,
    span: 38.4,
    row: [3.75, 0.24, -13, 14],
    pitch: 0.72,
    nose: [15.6, 3.9],
    tail: -9,
    fin: 5.35,
    lamps: [...ends(m.body), [2, 5.3, 0], [4, 2.5, -2.6], [4, 2.5, 2.6]],
  };
};
const small = async (): Promise<Kind> => {
  const m = await model("small");
  return {
    ...m,
    long: 8.9,
    span: 12.6,
    row: [1.75, 0.01, 100, -100],
    pitch: 1,
    nose: [100, 1.7],
    tail: -100,
    sits: [0.21, 0.62],
    lamps: [...ends(m.body), [-3.7, 3.8, 0], [2.6, 2.75, -2.4], [2.6, 2.75, 2.4]],
  };
};
/** The model shows it in the air, so the wheels are ours, and so is the maple leaf on each wing. */
const fighter = async (): Promise<Kind> => {
  const m = await model("fighter");
  return {
    ...m,
    long: 17.2,
    span: 12.3,
    row: [2, 0.01, 100, -100],
    pitch: 1,
    nose: [100, 2],
    tail: -100,
    lamps: [...ends(m.body), [-1, 3.3, 0], [5, 1.3, -0.2], [5, 1.3, 0.2]],
    fires: [
      [-8, 1.99, -0.48, 0.34],
      [-8, 1.99, 0.48, 0.34],
    ],
    body: added(m.body, [
      [
        [...wheel(5, 0, 0.28, 0.22, 1.7), ...both((s) => joined(wheel(-1, s * 1.35, 0.37, 0.28, 1.9)))],
        [0.05, 0.05, 0.05],
      ],
      [both((s) => leaf(-2.4, 2.36, s * 4.3, 1.1, true, -Math.PI / 2)), [0.7, 0.05, 0.06]],
    ]),
  };
};
/** The word on both sides of the tail, on the row of the picture where heli.mjs wrote it: white on the paint. */
const ROWS = { POLICE: 0, AMBULANCE: 1 },
  HIGH = 288,
  TALL = 128,
  WORD = { front: -0.55, rear: -2.75, wide: [0.232, 0.176], at: [1.6, 1.665], tall: 0.13 };
const signed = (g: THREE.BufferGeometry, sign: keyof typeof ROWS): THREE.BufferGeometry => {
  const top = (ROWS[sign] * TALL) / HIGH,
    low = ((ROWS[sign] + 1) * TALL) / HIGH,
    {
      front,
      rear,
      wide: [a, b],
      at: [p, q],
      tall,
    } = WORD;
  const boards = both((s) => {
    const [x0, z0, y0, x1, z1, y1] = s > 0 ? [rear, b, q, front, a, p] : [front, -a, p, rear, -b, q],
      at = [
        [x0, y0 - tall, z0],
        [x1, y1 - tall, z1],
        [x1, y1 + tall, z1],
        [x0, y0 + tall, z0],
      ],
      uv = [
        [0, low],
        [1, low],
        [1, top],
        [0, top],
      ],
      own = (list: readonly (readonly number[])[], n: number): THREE.Float32BufferAttribute =>
        new THREE.Float32BufferAttribute(list.flat(), n),
      four = (v: readonly number[]): number[][] => [v, v, v, v].map((l) => [...l]);
    return new THREE.BufferGeometry()
      .setAttribute("position", own(at, 3))
      .setAttribute("normal", own(four([0, 0, s]), 3))
      .setAttribute("uv", own(uv, 2))
      .setAttribute("tint", own(four([1, 1, 1]), 3))
      .setAttribute("part", own(four([PART.sign]), 1))
      .setAttribute("hub", own(four([0, 0]), 2))
      .setIndex([0, 1, 2, 0, 2, 3]);
  });
  return joined([shared(g), ...boards]);
};
const helicopters = async (): Promise<Kind[]> => {
  const m = await model("helicopter");
  return helis.map(
    ({ hull, coat, sign }): Kind => ({
      ...m,
      body: sign ? signed(m.body, sign) : m.body,
      long: 9.5,
      span: 3,
      row: [1.4, 0.3, 0.6, 4.4],
      pitch: 1,
      nose: [100, 2],
      tail: -100,
      heli: { hull, coat },
      lamps: [
        [0.2, 1.75, -0.95],
        [0.2, 1.75, 0.95],
        [-4.6, 1.75, 0],
        [0.4, 2.4, 0],
        [3.9, 0.55, -0.2],
        [3.9, 0.55, 0.2],
      ],
    }),
  );
};
let all: Promise<readonly Kind[]> | null = null;
/** All kinds in the order of KINDS in hull.ts, loaded once: the airliner, the one with propellers, the small one, the fighter and the helicopters. */
export const kinds = (): Promise<readonly Kind[]> =>
  (all ??= Promise.all([airliner(), turboprop(), small(), fighter(), helicopters()]).then(([a, b, c, d, more]) => [
    a,
    b,
    c,
    d,
    ...more,
  ]));
/** The same corners in a geometry of its own, for whoever adds a `coat` to it. */
export const shared = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  const own = new THREE.BufferGeometry().setIndex(g.index);
  for (const [name, a] of Object.entries(g.attributes)) own.setAttribute(name, a);
  own.boundingSphere = g.boundingSphere;
  return own;
};
