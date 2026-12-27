import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type Tone = readonly [number, number, number];
type Size = readonly [x: number, y: number, z: number];
const BARK: Tone = [0.12, 0.085, 0.055],
  HEWN: Tone = [0.36, 0.27, 0.16],
  PLANK: Tone = [0.27, 0.215, 0.15],
  GREY: Tone = [0.21, 0.185, 0.15],
  IRON: Tone = [0.05, 0.045, 0.045],
  FRESH: Tone = [0.5, 0.37, 0.21],
  SAND: Tone = [0.33, 0.28, 0.2],
  SOOT: Tone = [0.02, 0.018, 0.016];
const toned = (g: THREE.BufferGeometry, tone: Tone): THREE.BufferGeometry => {
  const n = g.attributes.position.count;
  g.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(
      Array.from({ length: n * 3 }, (_, k) => tone[k % 3] * (0.9 + 0.2 * (((k / 3) | 0) % 4 < 2 ? 1 : 0))),
      3,
    ),
  );
  g.deleteAttribute("uv");
  return g;
};
const block = ([x, y, z]: Size, [a, b, c]: Size, tone: Tone, turn = 0): THREE.BufferGeometry =>
  toned(new THREE.BoxGeometry(x, y, z).rotateY(turn).translate(a, b, c), tone);
const stick = (
  long: number,
  r: number,
  [a, b, c]: Size,
  tone: Tone,
  way: "x" | "y" | "z" = "x",
  sides = 6,
): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(r, r, long, sides);
  if (way === "x") g.rotateZ(Math.PI / 2);
  if (way === "z") g.rotateX(Math.PI / 2);
  return toned(g.translate(a, b, c), tone);
};
const whole = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  for (const p of parts) p.dispose();
  return g;
};
/** A slanting board: a face from one edge to another, seen from both sides. */
const slab = (p: readonly Size[], tone: Tone): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry().setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0].flatMap((k) => p[k]),
      3,
    ),
  );
  g.computeVertexNormals();
  return toned(g, tone);
};

/** A pile of boards, one metre high: the page stretches it. Four tiers that do not lie quite straight, and a slanting lid of boards that keeps the rain off. */
export const pile = (wide: number, deep: number): THREE.BufferGeometry => {
  const tiers = [
    [0.04, -0.05],
    [-0.06, 0.04],
    [0.05, 0.06],
    [-0.03, -0.04],
  ].map(([x, z], k, all) => {
    const g = new THREE.BoxGeometry(wide - 0.2, 1 / all.length, deep - 0.2).translate(x, (k + 0.5) / all.length, z),
      index = Array.from(g.index?.array ?? []);
    g.setIndex(index.filter((_, n) => n < 12 || n >= 24 || (k === all.length - 1 && n < 18)));
    return g;
  });
  const lid = new THREE.BoxGeometry(wide + 0.35, 0.016, deep + 0.6),
    p = lid.attributes.position;
  for (let k = 0; k < p.count; k += 1) p.setY(k, p.getY(k) + 1.045 + p.getZ(k) * 0.018);
  lid.computeVertexNormals();
  const g = mergeGeometries([...tiers, lid]),
    from = tiers.reduce((s, t) => s + t.attributes.position.count, 0);
  g.setAttribute(
    "lid",
    new THREE.Float32BufferAttribute(
      Array.from({ length: g.attributes.position.count }, (_, k) => Number(k >= from)),
      1,
    ),
  );
  g.deleteAttribute("uv");
  return g;
};
/** A push car of the yard on its light rails, with a load of boards. */
export const car = (): THREE.BufferGeometry =>
  whole([
    block([2.3, 0.14, 1.15], [0, 0.6, 0], GREY),
    ...[-0.4, 0.4].map((z) => block([2.1, 0.14, 0.12], [0, 0.46, z], GREY)),
    ...[-0.7, 0.7].flatMap((x) => [
      stick(1.0, 0.04, [x, 0.3, 0], IRON, "z", 5),
      ...[-0.45, 0.45].map((z) => stick(0.07, 0.24, [x, 0.3, z], IRON, "z", 10)),
    ]),
    block([4.4, 0.5, 0.95], [0, 0.95, 0], FRESH),
    block([4.7, 0.16, 0.7], [0.1, 1.28, 0.05], FRESH.map((v) => v * 0.86) as unknown as Tone),
  ]);
/** A log one metre long and one metre thick, along x. */
export const log = (): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(1, 1, 1, 6).rotateZ(Math.PI / 2);
  g.deleteAttribute("uv");
  return g;
};
/** The iron chain between two logs of a boom. */
export const chain = (): THREE.BufferGeometry =>
  whole([-0.32, 0, 0.32].map((x, k) => block([0.26, k % 2 ? 0.05 : 0.12, k % 2 ? 0.12 : 0.05], [x, 0.12, 0], IRON)));

const CRIB = [18.6, 7.4] as const,
  ROWS = [4, 3] as const;
/** The size of a raft in metres. */
export const RAFT = [CRIB[0] * ROWS[0] + 3, CRIB[1] * ROWS[1] + 1.6] as const;
const crib = (x: number, z: number, seed: number): THREE.BufferGeometry[] => [
  ...Array.from({ length: 13 }, (_, k) => {
    const s = Math.sin(seed * 9.1 + k * 3.7);
    return block(
      [CRIB[0] - 1.2 + s * 0.6, 0.5, 0.46],
      [x + s * 0.3, 0.05 + 0.03 * s, z + (k - 6) * 0.55],
      k % 5 === 2 ? GREY : HEWN,
    );
  }),
  ...[-7.6, -3.8, 0, 3.8, 7.6].map((o) => stick(CRIB[1] - 0.2, 0.15, [x + o, 0.44, z], BARK, "z")),
  ...[-2.2, 0.2, 2.4].map((o, k) =>
    block([CRIB[0] - 3 - k, 0.44, 0.44], [x + Math.sin(seed + k) * 0.7, 0.8, z + o], HEWN),
  ),
];
const hut = (x: number, z: number): THREE.BufferGeometry[] => [
  block([1.9, 1.0, 2.3], [x, 1.5, z], PLANK),
  slab(
    [
      [x - 1.15, 1.9, z + 1.3],
      [x + 0, 2.75, z + 1.3],
      [x + 0, 2.75, z - 1.3],
      [x - 1.15, 1.9, z - 1.3],
    ],
    GREY,
  ),
  slab(
    [
      [x + 1.15, 1.9, z + 1.3],
      [x, 2.75, z + 1.3],
      [x, 2.75, z - 1.3],
      [x + 1.15, 1.9, z - 1.3],
    ],
    GREY,
  ),
  ...[1.15, -1.15].map((o) =>
    slab(
      [
        [x - 0.95, 2, z + o],
        [x + 0.95, 2, z + o],
        [x, 2.7, z + o],
        [x, 2.7, z + o],
      ],
      PLANK,
    ),
  ),
  block([0.9, 0.75, 0.04], [x, 1.4, z + 1.16], SOOT),
];
/** Where the cook's fire burns on a raft: metres from its middle and over the water. */
export const HEARTH: Size = [1.2, 3.4, 0];
/**
 * A raft of squared timber: cribs of long sticks held by cross logs, loose sticks on top, the open roof of the cookery with its hearth of sand, the low huts the men sleep in, and long sweeps at both ends.
 * After 'Timber raft' by W. J. Topley, about 1880 (public domain).
 */
export const raft = (): THREE.BufferGeometry =>
  whole([
    ...Array.from({ length: ROWS[0] * ROWS[1] }, (_, k) =>
      crib(((k % ROWS[0]) - (ROWS[0] - 1) / 2) * CRIB[0], (Math.floor(k / ROWS[0]) - (ROWS[1] - 1) / 2) * CRIB[1], k),
    ).flat(),
    block([8.4, 0.12, 6.6], [0.4, 1.06, 0], PLANK),
    block([2.6, 0.42, 2], [HEARTH[0], 1.3, 0], SAND),
    block([1.1, 0.12, 0.9], [HEARTH[0], 1.56, 0], SOOT),
    ...[-3.4, 0.4, 4.2].flatMap((x) => [-3, 3].map((z) => stick(2.1, 0.09, [x, 2.1, z], BARK, "y"))),
    ...[-3.4, 0.4, 4.2].map((x) => stick(3, 0.09, [x, 2.4, 0], BARK, "y")),
    slab(
      [
        [-4.2, 3.0, 3.7],
        [5, 3.0, 3.7],
        [5, 3.8, 0.35],
        [-4.2, 3.8, 0.35],
      ],
      GREY,
    ),
    slab(
      [
        [-4.2, 3.0, -3.7],
        [5, 3.0, -3.7],
        [5, 3.8, -0.35],
        [-4.2, 3.8, -0.35],
      ],
      GREY,
    ),
    ...[
      [-2.4, 1.6],
      [-2.4, -1.5],
      [3.3, 1.9],
    ].map(([x, z]) => stick(0.8, 0.32, [x, 1.5, z], PLANK, "y", 9)),
    block([3.2, 0.3, 0.32], [1.2, 1.3, 2.4], HEWN),
    block([3.2, 0.3, 0.32], [1.2, 1.3, -2.4], HEWN),
    ...[
      [-13, 5],
      [-13, -4.6],
      [-17.5, 0.6],
      [14.5, 4.6],
      [14.5, -5],
      [19, 0],
    ].flatMap(([x, z]) => hut(x, z)),
    ...[-1, 1].flatMap((e) =>
      [-6.5, 0, 6.5].flatMap((z) => [
        stick(9.4, 0.09, [e * (RAFT[0] / 2 + 0.4), 1.35, z], PLANK),
        block([1.9, 0.05, 0.34], [e * (RAFT[0] / 2 + 5.2), 1.32, z], PLANK),
        block([0.4, 0.8, 0.4], [e * (RAFT[0] / 2 - 1.8), 0.85, z], BARK),
      ]),
    ),
    stick(7.5, 0.07, [-8.6, 4.4, 0], PLANK, "y"),
  ]);
