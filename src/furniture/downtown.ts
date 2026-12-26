import { BufferAttribute, BufferGeometry, LatheGeometry, Vector2 } from "three";
import { type Bead, block, disc, joined, limb, PAINT, painted, sheet } from "./forms.ts";

const SILVER = "#b4b9bd", PUCK = "#24272b", BLACK = "#3d3b38", ROCK = "#8f8b83", DARK = "#4a4c48", KEYS = "#cfcabb", GRANITE = "#a9abad";
/** The bowl of the first Stanley Cup: how far from the middle its bands are at each height. */
const BOWL: readonly (readonly [high: number, out: number])[] = [[0, 1.02], [0.12, 0.98], [0.4, 0.78], [0.7, 0.72], [1.0, 0.86], [1.35, 1.24], [1.75, 1.62], [2.3, 1.93], [2.9, 2.07], [3.45, 2.1]], BANDS = 44, GAP = 0.42;
const outAt = (y: number): number => { const k = Math.max(1, BOWL.findIndex(([high]) => high >= y - 1e-6)), [a, b] = [BOWL[k - 1], BOWL[k]]; return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]); };
/** A flat band that leaves the way through the middle free at the foot and closes it at the rim. */
const band = (k: number, steps: number): BufferGeometry => {
  const half = k < BANDS / 2 ? 0 : 1, part = ((k % (BANDS / 2)) + 0.5) / (BANDS / 2), at: number[] = [], index: number[] = [], wide = 0.075, thick = 0.03;
  for (let s = 0; s <= steps; s += 1) {
    const y = (3.45 * s) / steps, t = Math.min(1, Math.max(0, (y - 0.7) / 1.9)), open = GAP * (1 - t * t * (3 - 2 * t)), turn = half * Math.PI + open + part * (Math.PI - 2 * open), r = outAt(y);
    for (const [side, deep] of [[-wide, thick], [wide, thick], [wide, -thick], [-wide, -thick]]) at.push(Math.sin(turn) * (r + deep) + Math.cos(turn) * side, y, Math.cos(turn) * (r + deep) - Math.sin(turn) * side);
    if (s) for (let q = 0; q < 4; q += 1) { const a = s * 4 - 4 + q, b = s * 4 - 4 + ((q + 1) % 4); index.push(a, b, b + 4, a, b + 4, a + 4); }
  }
  const g = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(at), 3)).setIndex(index), flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return painted(flat, SILVER);
};
const stanley_bowl = (fine: boolean): BufferGeometry => joined([
  ...Array.from({ length: BANDS }, (_, k) => band(k, fine ? 14 : 6)),
  painted(new LatheGeometry([[2.06, 3.38], [2.16, 3.38], [2.16, 3.5], [2.06, 3.5], [2.06, 3.38]].map(([x, y]) => new Vector2(x, y)), fine ? 48 : 20), SILVER),
  disc(1.05, 0.52, PUCK, fine).translate(0, 0, 4.2),
]);
const boulders = [[-0.55, 0.05, 0.3, 0.9, 0.44, 0.7, 0.2], [0.3, 0, 0.35, 0.8, 0.5, 0.75, 0.9], [0.55, 0.05, -0.35, 0.95, 0.55, 0.7, 0.4], [-0.4, 0, -0.35, 1, 0.48, 0.8, 1.2], [0.95, -0.05, 0.1, 0.6, 0.36, 0.6, 0.7], [-1, -0.05, 0, 0.55, 0.34, 0.6, 0.1]];
/** It stands on its hind legs and has caught a salmon. */
const sparks_bear = (fine: boolean): BufferGeometry => {
  const part = (...beads: Bead[]) => limb(beads.map(([x, y, z, r]) => [x, y + 0.42, z, r]), BLACK, fine);
  return joined([
    ...boulders.map(([x, y, z, wide, high, deep, turn]) => block([wide, high, deep], [x, y + high / 2, z], ROCK, PAINT, [0, turn, 0.04])),
    part([-0.08, 1.12, 0.17, 0.27], [-0.3, 0.72, 0.21, 0.2], [-0.36, 0.38, 0.22, 0.13], [-0.27, 0.14, 0.23, 0.13]), part([-0.27, 0.1, 0.23, 0.12], [-0.1, 0.08, 0.24, 0.1]),
    part([0.0, 1.1, -0.2, 0.25], [0.16, 0.68, -0.24, 0.18], [0.12, 0.34, -0.25, 0.12], [0.16, 0.14, -0.25, 0.12]), part([0.16, 0.1, -0.25, 0.12], [0.33, 0.08, -0.25, 0.1]),
    part([-0.08, 1.05, 0, 0.34], [0.0, 1.4, 0, 0.37], [0.07, 1.8, 0, 0.36], [0.13, 2.15, 0, 0.3], [0.26, 2.42, 0, 0.23]),
    part([0.3, 2.5, 0, 0.21], [0.45, 2.64, 0, 0.19]), part([0.5, 2.68, 0.0, 0.12], [0.68, 2.86, 0, 0.09], [0.78, 2.96, 0, 0.065]), part([0.56, 2.58, 0, 0.08], [0.74, 2.72, 0, 0.055]),
    ...[-0.14, 0.14].map((z) => part([0.33, 2.68, z, 0.05], [0.3, 2.73, z, 0.045])),
    part([0.2, 2.08, 0.26, 0.17], [0.46, 1.84, 0.34, 0.13], [0.78, 1.76, 0.32, 0.1], [0.98, 1.7, 0.3, 0.09]), part([0.2, 2.1, -0.26, 0.17], [0.52, 1.98, -0.36, 0.13], [0.84, 2.0, -0.36, 0.1], [1.02, 1.98, -0.34, 0.09]),
    part([0.62, 2.96, 0.1, 0.03], [0.8, 2.9, 0.02, 0.075], [1.0, 2.93, -0.08, 0.05], [1.12, 3.0, -0.13, 0.02]), sheet([[1.1, 3.4], [1.3, 3.56], [1.24, 3.38], [1.3, 3.22]], 0.02, -0.12, BLACK),
  ]);
};
const CASE = [[0, 0], [1.5, 0], [1.5, 0.5], [1.34, 0.72], [1.08, 0.86], [0.92, 1.12], [0.78, 1.42], [0.52, 1.56], [0, 1.56]] as const, OPEN = 0.72;
/** Flat on its back: what runs up in the outline runs away from who looks at it. */
const level = (high: number, thick: number): BufferGeometry => sheet(CASE, thick, high, DARK).rotateX(-Math.PI / 2);
/** He sits at the left end of the keys and has turned to whoever comes by. The face is left plain. */
const peterson = (fine: boolean): BufferGeometry => {
  const part = (...beads: Bead[]) => limb(beads, DARK, fine), leg = (x: number, z: number, high: number, wide = 0.09) => block([wide, high, wide], [x, high / 2, z], DARK);
  return joined([
    level(0.98, 0.3), level(0.04, 0.04).rotateZ(OPEN).translate(0.02, 0.98, 0), limb([[1.02, 0.98, -0.36, 0.016], [0.96, 1.8, -0.36, 0.016]], DARK, fine),
    leg(0.1, -0.1, 0.7, 0.12), leg(1.4, -0.12, 0.7, 0.12), leg(0.4, -1.4, 0.7, 0.12),
    block([1.5, 0.07, 0.26], [0.75, 0.7, 0.12], DARK), block([1.3, 0.03, 0.15], [0.78, 0.75, 0.15], KEYS), block([1.3, 0.12, 0.04], [0.78, 0.83, 0.03], DARK),
    block([0.95, 0.08, 0.4], [-0.42, 0.5, 0.5], DARK), ...[-0.83, -0.01].flatMap((x) => [0.35, 0.65].map((z) => leg(x, z, 0.47, 0.07))),
    part([-0.14, 0.66, 0.46, 0.17], [-0.13, 0.9, 0.43, 0.2], [-0.12, 1.12, 0.42, 0.19], [-0.12, 1.24, 0.42, 0.1]), part([-0.12, 1.36, 0.44, 0.1], [-0.12, 1.45, 0.45, 0.105]),
    part([-0.33, 1.13, 0.42, 0.075], [-0.36, 0.9, 0.52, 0.065], [-0.17, 0.82, 0.68, 0.05]), part([0.09, 1.13, 0.4, 0.075], [0.18, 0.92, 0.42, 0.065], [0.32, 0.83, 0.28, 0.05]),
    part([-0.2, 0.62, 0.55, 0.095], [-0.1, 0.6, 0.92, 0.085], [-0.02, 0.32, 1.02, 0.065], [0.03, 0.1, 1.08, 0.05]), part([0.04, 0.06, 1.1, 0.05], [0.12, 0.05, 1.26, 0.045]),
    part([-0.05, 0.62, 0.53, 0.095], [0.16, 0.6, 0.82, 0.085], [0.3, 0.32, 0.9, 0.065], [0.4, 0.1, 0.96, 0.05]), part([0.42, 0.06, 0.97, 0.05], [0.54, 0.05, 1.08, 0.045]),
  ]);
};
const ring = (r: number, many: number): [number, number][] => Array.from({ length: many }, (_, k) => [Math.sin((k / many) * 2 * Math.PI) * r, Math.cos((k / many) * 2 * Math.PI) * r + 2.62]);
/** Plain granite: the knots and pictures cut into the real one are left out. */
const celtic_cross = (fine: boolean): BufferGeometry => joined([
  block([1.5, 0.16, 0.95], [0, 0.08, 0], GRANITE), sheet([[-0.6, 0.16], [0.6, 0.16], [0.45, 0.92], [-0.45, 0.92]], 0.62, 0.31, GRANITE), block([0.62, 0.1, 0.36], [0, 0.96, 0], GRANITE),
  sheet([[-0.24, 1], [0.24, 1], [0.17, 2.4], [0.17, 3.3], [-0.17, 3.3], [-0.17, 2.4]], 0.22, 0.11, GRANITE), block([0.42, 0.12, 0.27], [0, 3.32, 0], GRANITE), block([1.24, 0.34, 0.22], [0, 2.62, 0], GRANITE),
  sheet(ring(0.5, fine ? 32 : 14), 0.13, 0.065, GRANITE, PAINT, ring(0.39, fine ? 32 : 14)),
]);
const PINK = "#8b6660", ROSE = "#815c56", CEMENT = "#b7b1a6", PALE = "#c3beb4", STEPS = 5, TREAD = 0.4, DECK = 0.85, FRONT = -STEPS * TREAD - 0.35;
/** The red gate towards Elgin Street, up five steps, and the passage of concrete frames behind it. */
const rights_arch = (): BufferGeometry => joined([
  ...Array.from({ length: STEPS }, (_, k) => { const high = (DECK * (k + 1)) / STEPS; return block([4.7, high, TREAD], [0, high / 2, -TREAD * (k + 0.5)], k % 2 ? CEMENT : PALE); }),
  block([4.7, DECK + 0.4, 9.6], [0, DECK / 2 - 0.2, -STEPS * TREAD - 4.8], CEMENT),
  ...[-1.21, 1.21].map((x) => block([1.14, 2.95, 0.36], [x, DECK + 1.475, FRONT], PINK)), block([2.8, 2.95, 0.36], [0, DECK + 4.425, FRONT], ROSE), block([3.1, 2.4, 0.3], [0, DECK + 4.15, FRONT - 0.33], PALE),
  ...[0, 1, 2, 3].flatMap((k) => { const z = FRONT - 1.6 - k * 1.9, high = 3.3 - k * 0.28; return [...[-1.05, 1.05].map((x) => block([0.46, high, 0.5], [x, DECK + high / 2, z], PALE)), block([2.9, 0.42, 0.5], [0, DECK + high + 0.21, z], CEMENT), ...(k % 2 ? [] : [block([0.9, 0.5, 0.5], [0, DECK + high + 0.67, z], PALE)])]; }),
]);
const COPPER = "#54402f";
interface Dancer { at: Vec; tall: number; turn: number; lean: number; arms: readonly [elbow: Vec3, hand: Vec3][] }
type Vec = readonly [x: number, z: number];
type Vec3 = readonly [x: number, y: number, z: number];
/** Somebody long and thin who dances, in one piece from head to foot. */
const dancer = ({ at: [x, z], tall, turn, lean, arms }: Dancer, fine: boolean): BufferGeometry[] => {
  const part = (...beads: Bead[]) => limb(beads.map(([a, b, c, r]): Bead => [a + lean * b * b, b, c, r]), COPPER, fine, PAINT, 9);
  return [
    part([-0.02, 1.02, 0, 0.1], [0.01, 1.2, 0, 0.075], [0, 1.42, 0, 0.115], [0, 1.52, 0, 0.09]), part([0, 1.58, 0, 0.042], [0, 1.68, 0, 0.04]), part([0, 1.76, 0.01, 0.085], [0, 1.84, 0, 0.1]),
    part([-0.06, 1.0, 0, 0.085], [-0.2, 0.54, 0.1, 0.055], [-0.3, 0.08, 0.02, 0.04]), part([0.06, 1.0, 0, 0.085], [0.24, 0.56, 0.12, 0.055], [0.22, 0.08, -0.14, 0.04]), part([-0.3, 0.05, 0.03, 0.04], [-0.33, 0.04, 0.17, 0.03]), part([0.22, 0.05, -0.12, 0.04], [0.24, 0.04, 0.03, 0.03]),
    ...arms.map(([elbow, hand], k) => part([(k ? 1 : -1) * 0.13, 1.46, 0, 0.05], [...elbow, 0.036], [...hand, 0.026])),
  ].map((g) => g.scale(tall, tall, tall).rotateY(turn).translate(x, 0.1, z));
};
const joy = (fine: boolean): BufferGeometry => joined([
  disc(1.15, 0.1, GRANITE, fine),
  ...dancer({ at: [0.55, 0.1], tall: 1.12, turn: -0.5, lean: -0.03, arms: [[[-0.42, 1.5, 0.12], [-0.66, 1.78, 0.2]], [[0.4, 1.36, 0], [0.62, 1.12, 0.1]]] }, fine),
  ...dancer({ at: [-0.52, 0.05], tall: 1.06, turn: 0.6, lean: -0.07, arms: [[[-0.36, 1.68, 0], [-0.3, 2.06, 0.06]], [[0.34, 1.68, 0.1], [0.42, 2.02, 0.1]]] }, fine),
  ...dancer({ at: [0.0, -0.55], tall: 0.78, turn: 0.1, lean: 0.03, arms: [[[-0.32, 1.72, 0.05], [-0.42, 2.08, 0.12]], [[0.32, 1.72, 0.05], [0.44, 2.06, 0.1]]] }, fine),
]);
export const downtown = { stanley_bowl, sparks_bear, peterson, celtic_cross, rights_arch, joy };
