import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Matrix4,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { DRUMS, STICKS, type Three } from "./hold.ts";

/** What the band carries, in one shape for each sort. Pipes and drums hang on the chest, with the shoulders as their origin as in hold.ts; sticks and mace lie along y with the hand at 0. No badge and no letters on anything. */
const BLACK = 0x121113,
  SILVER = 0xa4a9b2,
  IVORY = 0xe9e3d2,
  BAG = 0x141c3a,
  RED = 0xa3121a,
  GOLD = 0xc89a3c,
  SHELL = 0x16203f,
  SKIN = 0xeeeae0,
  WOOD = 0xb77a3a,
  FELT = 0xf1efe8,
  UP = new Vector3(0, 1, 0);
const v = ([x, y, z]: Three): Vector3 => new Vector3(x, y, z),
  inked = (g: BufferGeometry, colour: number): BufferGeometry => {
    const n = g.getAttribute("position").count,
      c = new Color(colour),
      all = new Float32Array(n * 3);
    for (let k = 0; k < n; k += 1) c.toArray(all, k * 3);
    return g.setAttribute("color", new BufferAttribute(all, 3));
  };
/** A turned piece from one point to another. */
const rod = (from: Three, to: Three, thick: number, colour: number, end = thick, sides = 8): BufferGeometry => {
  const a = v(from),
    way = v(to).sub(a),
    long = way.length();
  return inked(new CylinderGeometry(end, thick, long, sides), colour).applyMatrix4(
    new Matrix4().compose(
      a.addScaledVector(way, 0.5),
      new Quaternion().setFromUnitVectors(UP, way.normalize()),
      new Vector3(1, 1, 1),
    ),
  );
};
const along = (from: Three, to: Three, t: number): Three => [
  from[0] + (to[0] - from[0]) * t,
  from[1] + (to[1] - from[1]) * t,
  from[2] + (to[2] - from[2]) * t,
];
/** A pipe: its wood, a slide of silver, and rings at `rings` parts of its length. */
const pipe = (from: Three, to: Three, thick: number, rings: readonly number[]): BufferGeometry[] => {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  return [
    rod(from, to, thick, BLACK, thick * 1.05),
    ...rings.map((t) => rod(along(from, to, t), along(from, to, t + 0.022 / long), thick * 1.75, IVORY, thick * 1.75)),
    rod(along(from, to, 0.97), to, thick * 1.7, SILVER, thick * 1.5),
  ];
};
const ball = (at: Three, [x, y, z]: Three, colour: number, wide = 12, high = 8): BufferGeometry =>
  inked(new SphereGeometry(1, wide, high), colour)
    .scale(x, y, z)
    .translate(...at);
const pipes = (): BufferGeometry[] => {
  const stock: Three = [0.17, -0.13, 0.06],
    bass: Three = [0.175, 0.72, -0.24],
    head: Three = [0.17, -0.11, 0.06];
  /** The cloth hangs from the long drone and falls behind the shoulder: red on both sides, on a larger golden one whose edge is the fringe. */
  const cloth = (colour: number, rim: number, out: number): BufferGeometry => {
    const g = inked(new PlaneGeometry(1, 1, 6, 6), colour),
      at = g.getAttribute("position");
    for (let k = 0; k < at.count; k += 1) {
      const s = rim + (at.getX(k) + 0.5) * (1 - 2 * rim),
        t = (0.5 - at.getY(k)) * (1 - rim),
        top = along(head, bass, 0.93 - 0.4 * s);
      at.setXYZ(
        k,
        top[0] + 0.012 + out + 0.018 * Math.sin(t * 5 + s * 4),
        top[1] - 0.03 * t - t * 0.27 * (1 - 0.35 * s),
        top[2] - 0.02 - 0.24 * t * (1 - 0.25 * s),
      );
    }
    g.computeVertexNormals();
    return g;
  };
  return [
    ball([0.172, -0.26, 0.085], [0.075, 0.125, 0.165], BAG, 16, 12),
    rod([0.172, -0.25, 0.17], [0.112, -0.2, 0.275], 0.085, BAG, 0.024, 14),
    ...pipe([0.14, -0.17, 0.19], [0.025, 0.1, 0.165], 0.011, [0.25, 0.6]),
    rod([0.025, 0.1, 0.165], [0.006, 0.125, 0.128], 0.007, IVORY),
    ...pipe([0.105, -0.2, 0.27], [-0.01, -0.53, 0.325], 0.012, [0.12]),
    rod([-0.01, -0.53, 0.325], [-0.012, -0.545, 0.328], 0.026, IVORY, 0.016),
    ...pipe(stock, bass, 0.016, [0.18, 0.45, 0.7]),
    ...pipe([0.2, -0.13, 0.05], [0.29, 0.42, -0.2], 0.014, [0.22, 0.6]),
    ...pipe([0.215, -0.14, 0.08], [0.37, 0.38, -0.13], 0.014, [0.22, 0.6]),
    rod(along(stock, bass, 0.66), [0.36, 0.33, -0.12], 0.006, GOLD),
    cloth(GOLD, 0, 0),
    cloth(RED, 0.07, 0.004),
    cloth(RED, 0.07, -0.004),
  ];
};
const hung = (does: "side" | "tenor", colour: number): BufferGeometry[] => {
  const {
      at: [x, y, z],
      round,
      deep,
    } = DRUMS[does],
    hoop = (h: number): BufferGeometry =>
      rod([x, h - 0.018, z], [x, h + 0.018, z], round + 0.008, IVORY, round + 0.008, 24);
  return [
    rod([x, y - deep, z], [x, y, z], round, colour, round, 24),
    inked(new CylinderGeometry(round - 0.006, round - 0.006, 0.004, 24), SKIN).translate(x, y + 0.02, z),
    hoop(y),
    hoop(y - deep),
    ...Array.from({ length: 10 }, (_, k) => {
      const a = (k / 10) * Math.PI * 2;
      return rod(
        [x + Math.sin(a) * (round + 0.004), y - deep, z + Math.cos(a) * (round + 0.004)],
        [x + Math.sin(a + 0.3) * (round + 0.004), y, z + Math.cos(a + 0.3) * (round + 0.004)],
        0.003,
        FELT,
        0.003,
        4,
      );
    }),
    inked(new BoxGeometry(0.05, 0.02, z - round - 0.08), FELT).translate(x, y + 0.03, (z - round + 0.1) / 2),
  ];
};
const great = (): BufferGeometry[] => {
  const {
      at: [x, y, z],
      round,
      deep,
    } = DRUMS.bass,
    half = deep / 2,
    hoop = (side: number): BufferGeometry =>
      rod([x + side * (half - 0.02), y, z], [x + side * (half + 0.02), y, z], round + 0.01, RED, round + 0.01, 32);
  return [
    rod([x - half, y, z], [x + half, y, z], round, SHELL, round, 32),
    hoop(-1),
    hoop(1),
    ...[-1, 1].flatMap((side) => [
      rod([x + side * (half + 0.018), y, z], [x + side * (half + 0.024), y, z], round - 0.012, SKIN, round - 0.012, 32),
      inked(new TorusGeometry(round - 0.03, 0.004, 4, 32), SHELL)
        .rotateY(Math.PI / 2)
        .translate(x + side * (half + 0.025), y, z),
    ]),
  ];
};
const mace = (): BufferGeometry[] => {
  const { long, behind } = STICKS.mace;
  return [
    rod([0, -behind + 0.05, 0], [0, long * 0.72, 0], 0.017, WOOD, 0.013, 10),
    rod([0, long * 0.72, 0], [0, long, 0], 0.013, SILVER, 0.005),
    ball([0, -behind - 0.02, 0], [0.055, 0.05, 0.055], SILVER, 14, 10),
    rod([0, -behind + 0.02, 0], [0, -behind + 0.13, 0], 0.03, SILVER, 0.019, 12),
    ball([0, -behind - 0.085, 0], [0.024, 0.026, 0.024], GOLD, 10, 6),
    rod([0, -behind - 0.075, 0], [0, -behind - 0.055, 0], 0.036, GOLD, 0.03, 12),
  ];
};
const stick = (long: number, behind: number, tip: BufferGeometry, thick = 0.007): BufferGeometry[] => [
  rod([0, -behind, 0], [0, long, 0], thick, WOOD, thick * 0.7, 6),
  tip,
];
const made = {
  pipes,
  side: () => hung("side", SHELL),
  tenor: () => hung("tenor", SHELL),
  bass: great,
  mace,
  stick: () =>
    stick(STICKS.side.long, STICKS.side.behind, ball([0, STICKS.side.long, 0], [0.007, 0.012, 0.007], WOOD, 6, 5)),
  beater: () =>
    stick(STICKS.bass.long, STICKS.bass.behind, ball([0, STICKS.bass.long, 0], [0.038, 0.038, 0.038], FELT, 10, 8)),
} as const;
export type Gear = keyof typeof made;
export const GEAR = Object.keys(made) as Gear[];
/** One shape with its colours in its corners. */
export const shapeOf = (of: Gear): BufferGeometry => {
  const all = made[of]().map((g) => {
      const one = g.index ? g.toNonIndexed() : g;
      one.deleteAttribute("uv");
      return one;
    }),
    whole = mergeGeometries(all);
  if (!whole) throw new Error(`no shape for ${of}`);
  return whole;
};
export const look = (): MeshStandardMaterial =>
  new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1, side: DoubleSide });
