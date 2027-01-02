import { tintOf, WHITE } from "./material-slots.ts";
import type { Frame, Point, Spot } from "./mesh-writer.ts";
import { inFrame, KIT, Mesh } from "./mesh-writer.ts";

const HEM = 0.135;
const enamel = (hex: string) => tintOf("painted_metal", hex);
const [OXIDE, CREAM] = [enamel("#742a20"), enamel("#e8dfc8")];
const OUTSIDE: Spot[] = [
  [HEM, 0],
  [0.131, 0.027],
  [0.112, 0.06],
  [0.078, 0.09],
  [0.043, 0.112],
  [0.022, 0.135],
];
const INSIDE: Spot[] = [
  [0.022, 0.108],
  [0.075, 0.086],
  [0.108, 0.057],
  [0.127, 0.027],
  [HEM, 0],
];
const JOINT: Spot[] = [
  [0.026, 0.13],
  [0.029, 0.142],
  [0.016, 0.152],
  [0.012, 0.17],
  [0, 0.172],
];
const GLASS: Spot[] = [
  [0, 0.062],
  [0.045, 0.063],
  [0.052, 0.07],
];
export function cap(mesh: Mesh, frame: Frame, at: Point, sides = 28) {
  mesh.lathe("painted_metal", OXIDE, frame, at, OUTSIDE, sides);
  mesh.lathe("painted_metal", CREAM, frame, at, INSIDE, sides);
  mesh.lathe("brass", WHITE, frame, at, JOINT, sides / 2);
  mesh.lathe("opal", WHITE, frame, at, GLASS, sides / 2);
}
export function capLamp() {
  const mesh = new Mesh();
  const out = 0.24;
  mesh.block("brass", WHITE, KIT, [-0.035, 0.035], [-0.05, 0.05], [0, 0.012], 0.003);
  const bend = Array.from({ length: 9 }, (_, k): Point => {
    const a = Math.PI * (1 - k / 8);
    return [0, 0.03 + 0.07 * Math.sin(a), out - 0.07 + 0.07 * Math.cos(a)];
  });
  mesh.tube("painted_metal", OXIDE, KIT, [[0, 0, 0.01], [0, 0.005, 0.07], ...bend, [0, -0.01, out]], 0.009, 10);
  cap(mesh, { ...KIT, at: inFrame(KIT, 0, -0.17, out) }, [0, 0, 0]);
  return mesh.smoothed(50);
}
