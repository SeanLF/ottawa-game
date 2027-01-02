import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { paint, rodBetween } from "../../base/drawing/shape.ts";
import { DRUMS, STICKS, type Three } from "./hand-grips.ts";

const BLACK = 0x121113,
  SILVER = 0xa4a9b2,
  IVORY = 0xe9e3d2,
  BAG = 0x141c3a,
  RED = 0xa3121a,
  GOLD = 0xc89a3c,
  SHELL = 0x16203f,
  SKIN = 0xeeeae0,
  WOOD = 0xb77a3a,
  FELT = 0xf1efe8;
const along = (from: Three, to: Three, t: number): Three => [
  from[0] + (to[0] - from[0]) * t,
  from[1] + (to[1] - from[1]) * t,
  from[2] + (to[2] - from[2]) * t,
];
const pipe = (from: Three, to: Three, thick: number, rings: readonly number[]): BufferGeometry[] => {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  return [
    paint(rodBetween(from, to, thick, { end: thick * 1.05 }), BLACK),
    ...rings.map((t) =>
      paint(
        rodBetween(along(from, to, t), along(from, to, t + 0.022 / long), thick * 1.75, { end: thick * 1.75 }),
        IVORY,
      ),
    ),
    paint(rodBetween(along(from, to, 0.97), to, thick * 1.7, { end: thick * 1.5 }), SILVER),
  ];
};
const ball = (at: Three, [x, y, z]: Three, colour: number, wide = 12, high = 8): BufferGeometry =>
  paint(new SphereGeometry(1, wide, high), colour)
    .scale(x, y, z)
    .translate(...at);
const pipes = (): BufferGeometry[] => {
  const stock: Three = [0.17, -0.13, 0.06],
    bass: Three = [0.175, 0.72, -0.24],
    head: Three = [0.17, -0.11, 0.06];
  const cloth = (colour: number, rim: number, out: number): BufferGeometry => {
    const g = paint(new PlaneGeometry(1, 1, 6, 6), colour),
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
    paint(rodBetween([0.172, -0.25, 0.17], [0.112, -0.2, 0.275], 0.085, { end: 0.024, sides: 14 }), BAG),
    ...pipe([0.14, -0.17, 0.19], [0.025, 0.1, 0.165], 0.011, [0.25, 0.6]),
    paint(rodBetween([0.025, 0.1, 0.165], [0.006, 0.125, 0.128], 0.007), IVORY),
    ...pipe([0.105, -0.2, 0.27], [-0.01, -0.53, 0.325], 0.012, [0.12]),
    paint(rodBetween([-0.01, -0.53, 0.325], [-0.012, -0.545, 0.328], 0.026, { end: 0.016 }), IVORY),
    ...pipe(stock, bass, 0.016, [0.18, 0.45, 0.7]),
    ...pipe([0.2, -0.13, 0.05], [0.29, 0.42, -0.2], 0.014, [0.22, 0.6]),
    ...pipe([0.215, -0.14, 0.08], [0.37, 0.38, -0.13], 0.014, [0.22, 0.6]),
    paint(rodBetween(along(stock, bass, 0.66), [0.36, 0.33, -0.12], 0.006), GOLD),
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
      paint(rodBetween([x, h - 0.018, z], [x, h + 0.018, z], round + 0.008, { end: round + 0.008, sides: 24 }), IVORY);
  return [
    paint(rodBetween([x, y - deep, z], [x, y, z], round, { end: round, sides: 24 }), colour),
    paint(new CylinderGeometry(round - 0.006, round - 0.006, 0.004, 24), SKIN).translate(x, y + 0.02, z),
    hoop(y),
    hoop(y - deep),
    ...Array.from({ length: 10 }, (_, k) => {
      const a = (k / 10) * Math.PI * 2;
      return paint(
        rodBetween(
          [x + Math.sin(a) * (round + 0.004), y - deep, z + Math.cos(a) * (round + 0.004)],
          [x + Math.sin(a + 0.3) * (round + 0.004), y, z + Math.cos(a + 0.3) * (round + 0.004)],
          0.003,
          { end: 0.003, sides: 4 },
        ),
        FELT,
      );
    }),
    paint(new BoxGeometry(0.05, 0.02, z - round - 0.08), FELT).translate(x, y + 0.03, (z - round + 0.1) / 2),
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
      paint(
        rodBetween([x + side * (half - 0.02), y, z], [x + side * (half + 0.02), y, z], round + 0.01, {
          end: round + 0.01,
          sides: 32,
        }),
        RED,
      );
  return [
    paint(rodBetween([x - half, y, z], [x + half, y, z], round, { end: round, sides: 32 }), SHELL),
    hoop(-1),
    hoop(1),
    ...[-1, 1].flatMap((side) => [
      paint(
        rodBetween([x + side * (half + 0.018), y, z], [x + side * (half + 0.024), y, z], round - 0.012, {
          end: round - 0.012,
          sides: 32,
        }),
        SKIN,
      ),
      paint(new TorusGeometry(round - 0.03, 0.004, 4, 32), SHELL)
        .rotateY(Math.PI / 2)
        .translate(x + side * (half + 0.025), y, z),
    ]),
  ];
};
const mace = (): BufferGeometry[] => {
  const { long, behind } = STICKS.mace;
  return [
    paint(rodBetween([0, -behind + 0.05, 0], [0, long * 0.72, 0], 0.017, { end: 0.013, sides: 10 }), WOOD),
    paint(rodBetween([0, long * 0.72, 0], [0, long, 0], 0.013, { end: 0.005 }), SILVER),
    ball([0, -behind - 0.02, 0], [0.055, 0.05, 0.055], SILVER, 14, 10),
    paint(rodBetween([0, -behind + 0.02, 0], [0, -behind + 0.13, 0], 0.03, { end: 0.019, sides: 12 }), SILVER),
    ball([0, -behind - 0.085, 0], [0.024, 0.026, 0.024], GOLD, 10, 6),
    paint(rodBetween([0, -behind - 0.075, 0], [0, -behind - 0.055, 0], 0.036, { end: 0.03, sides: 12 }), GOLD),
  ];
};
const stick = (long: number, behind: number, tip: BufferGeometry, thick = 0.007): BufferGeometry[] => [
  paint(rodBetween([0, -behind, 0], [0, long, 0], thick, { end: thick * 0.7, sides: 6 }), WOOD),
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
