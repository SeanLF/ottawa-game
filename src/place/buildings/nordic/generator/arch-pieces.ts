import type { EndName } from "./arch-ends.ts";
import { ENDS } from "./arch-ends.ts";
import { ARCH } from "./arch-layout.ts";
import { ring } from "./joinery.ts";
import { shaded, WHITE } from "./material-slots.ts";
import type { Spot } from "./mesh-writer.ts";
import { inFrame, KIT, Mesh } from "./mesh-writer.ts";
import { relievingArch } from "./ornament-pieces.ts";
import { SPECIAL } from "./special-arches.ts";

const { wide: WIDE, crown: CROWN } = ENDS.brick;
const HALF = WIDE / 2;
const DOOR = { wide: 1, high: 2.1 };
export const WINDOW = { wide: 1.7, low: 0.75, high: 2.05 };
export function passageDoor() {
  const mesh = new Mesh();
  const half = DOOR.wide / 2;
  const rect = { u: [-half - 0.1, half + 0.1] as Spot, y: [0, DOOR.high + 0.1] as Spot };
  ring(mesh, "shop_wood", rect, { side: 0.1, top: 0.1, bottom: 0.04 }, [0, 0.09], "lrt");
  mesh.box("shop_wood", shaded(WHITE, 0.9), KIT, [-half, half], [0.04, DOOR.high], [0.02, 0.04], "f");
  for (const [u, y] of [
    [
      [-half + 0.1, -0.05],
      [0.16, 0.86],
    ],
    [
      [0.05, half - 0.1],
      [0.16, 0.86],
    ],
    [
      [-half + 0.1, -0.05],
      [1, 1.5],
    ],
    [
      [0.05, half - 0.1],
      [1, 1.5],
    ],
  ] as [Spot, Spot][])
    mesh.block("shop_wood", WHITE, KIT, u, y, [0.03, 0.062], 0.014);
  mesh.box("glass_window", WHITE, KIT, [-half + 0.1, half - 0.1], [1.62, DOOR.high - 0.1], [0.04, 0.046], "f");
  mesh.block("brass", WHITE, KIT, [half - 0.09, half - 0.05], [0.98, 1.12], [0.04, 0.1], 0.006);
  mesh.block("cut_stone", shaded(WHITE, 0.8), KIT, [-half - 0.12, half + 0.12], [-0.12, 0.04], [0, 0.2], 0.01);
  return mesh;
}
export function passageWindow() {
  const mesh = new Mesh();
  const half = WINDOW.wide / 2;
  const { low, high } = WINDOW;
  const rect = { u: [-half - 0.08, half + 0.08] as Spot, y: [low, high] as Spot };
  ring(mesh, "shop_wood", rect, { side: 0.08, top: 0.09, bottom: 0.09 }, [0, 0.1], "lrtd");
  mesh.box("glass_window", WHITE, KIT, [-half, half], [low + 0.09, high - 0.09], [0.03, 0.036], "f");
  for (const u of [-half / 3, half / 3])
    mesh.box("shop_wood", WHITE, KIT, [u - 0.02, u + 0.02], [low + 0.09, high - 0.09], [0.03, 0.07], "flr");
  mesh.block("shop_wood", WHITE, KIT, [-half - 0.14, half + 0.14], [low - 0.06, low], [0, 0.24], 0.008);
  for (const u of [-half + 0.1, half - 0.1])
    mesh.block("shop_wood", shaded(WHITE, 0.85), KIT, [u - 0.03, u + 0.03], [low - 0.26, low - 0.06], [0, 0.18], 0.006);
  return mesh;
}
function beam(half: number, out: Spot) {
  const mesh = new Mesh();
  mesh.block("larch", WHITE, KIT, [-half, half], [0, ARCH.beam], out, 0.012);
  return mesh;
}
export const passageBeam = (wide: number) => beam(wide / 2, [-0.1, 0.1]);
const RINGS: Record<EndName, () => Mesh> = {
  ...SPECIAL,
  brick: () => relievingArch("brick_red"),
  limestone: () => relievingArch("cut_stone"),
  timber: () => beam(HALF + ENDS.timber.jamb + 0.05, [-0.1, 0.12]),
};
export const passageRing = (end: EndName) => RINGS[end]();
export type Way = -1 | 1;
const FOOT = -ARCH.step - 0.2;
const COURSE = 0.32;
const spanOf = (way: Way, from: number, to: number): Spot => (way > 0 ? [from, to] : [-to, -from]);
export function limestoneJamb(way: Way) {
  const mesh = new Mesh();
  const spring = CROWN - ARCH.rise;
  mesh.block(
    "cut_stone",
    WHITE,
    KIT,
    spanOf(way, -0.03, ENDS.limestone.jamb),
    [spring - 0.16, spring],
    [0, 0.075],
    0.01,
  );
  for (let k = 0, top = spring - 0.16; top > FOOT; k++, top -= COURSE)
    mesh.block(
      "cut_stone",
      shaded(WHITE, k % 3 ? 1 : 0.92),
      KIT,
      spanOf(way, 0, k % 2 ? 0.18 : 0.28),
      [top - COURSE + 0.012, top],
      [0, 0.035],
      0.008,
    );
  return mesh;
}
export function timberJamb(way: Way) {
  const mesh = new Mesh();
  mesh.block("cut_stone", WHITE, KIT, spanOf(way, -0.04, 0.24), [FOOT, 0.42], [0, 0.13], 0.015);
  mesh.block("larch", WHITE, KIT, spanOf(way, 0, ENDS.timber.jamb), [0.42, CROWN], [0, 0.1], 0.012);
  const [low, high] = [inFrame(KIT, way * 0.02, CROWN - 0.52, 0.02), inFrame(KIT, way * -0.5, CROWN, 0.02)];
  mesh.bar("larch", shaded(WHITE, 0.94), [low, high], [0, 0, -1], [0.12, 0.06]);
  return mesh;
}
