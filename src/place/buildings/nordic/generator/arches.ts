import type { EndName } from "./arch-ends.ts";
import { endOf } from "./arch-ends.ts";
import type { Arch } from "./arch-layout.ts";
import { ARCH, archHoles } from "./arch-layout.ts";
import type { Way } from "./arch-pieces.ts";
import { WINDOW } from "./arch-pieces.ts";
import type { Hole, Site, Skin } from "./build-site.ts";
import { loft, outline } from "./curved-loft.ts";
import type { Opening } from "./js/facade.js";
import { colour, hexOf, surroundOf, tintOf, WHITE } from "./material-slots.ts";
import type { Frame, Mesh, Point, Spot } from "./mesh-writer.ts";
import { behind, inFrame } from "./mesh-writer.ts";

const BAND = 0.6;
const OVER = 0.02;
const BEAMS = 1.4;
const [LARCH, BURNT, RED] = ["#a88458", "#6e3a2c", "#8a4a34"];
const [LIME, TRAVERTINE] = ["#e9dfc8", "#d9c9a8"];
const white = "#ffffff";
const SURE = { slot: "stucco" as const, tint: tintOf("stucco", LIME) };
const LINING: Partial<Record<EndName, Skin>> = {
  roman: { slot: "cut_stone", tint: tintOf("cut_stone", TRAVERTINE) },
};
function pave(mesh: Mesh, frame: Frame, u: number, wide: number, deep: number, [street, court]: Arch["edges"]) {
  const half = wide / 2;
  const strips: [slot: "setts" | "flagstone", from: number, to: number][] = [
    ["setts", -half, -BAND],
    ["flagstone", -BAND, BAND],
    ["setts", BAND, half],
  ];
  const level = ([low, high]: Spot, at: number) => low + ((high - low) * (at + half)) / wide + OVER;
  for (const [slot, from, to] of strips) {
    const near = [from, to].map((at): Point => [u + at, level(street, at), 0]);
    const far = [from, to].map((at): Point => [u + at, level(court, at), -deep]);
    const under = ([p, y, out]: Point): Point => [p, y - 0.3, out];
    mesh.quad(slot, WHITE, frame, near[0], near[1], far[1], far[0]);
    mesh.quad(slot, WHITE, frame, under(near[0]), under(near[1]), near[1], near[0]);
    mesh.quad(slot, WHITE, frame, under(far[1]), under(far[0]), far[0], far[1]);
  }
}
function hall({ mesh, frame, b }: Site, arch: Arch, front: Hole, back: Hole) {
  const { wide, crown, roof } = endOf(arch.end);
  const top = Math.max(...arch.floors) + crown;
  const span = { u: [arch.u - wide / 2, arch.u + wide / 2] as Spot, y: [front.y[0], top] as Spot };
  const line = outline({ ...span, rise: roof === "vault" ? ARCH.rise : 0 });
  const { slot, tint } = SURE;
  const loops = [-front.deep, back.deep - b.depth].map((out) => ({ line, out }));
  loft(mesh, slot, tint, frame, loops, false);
  const seen = behind(frame, -front.deep);
  const turned = (ring: Spot[]) => ring.map(([u, y]): Spot => [-u, y]);
  const inside = (ring: Spot[] = []) => ring.map(([u, y], k): Spot => [u, k && k < ring.length - 1 ? y : y + 0.01]);
  mesh.sheet(slot, tint, seen, turned(line), [turned(inside(front.line))]);
  const far = { ...frame, at: inFrame(frame, 0, 0, back.deep - b.depth) };
  const mirrored = back.line?.map(([u, y]): Spot => [b.width - u, y]).toReversed();
  mesh.sheet(slot, tint, far, line.toReversed(), [inside(mirrored)]);
}
export function addArch(site: Site, arch: Arch): { holes: Hole[]; taken: (o: Opening) => boolean } {
  const { b, side, kit, put, mesh, frame } = site;
  if (side !== 0 && side !== 2) return { holes: [], taken: () => false };
  const [front, back] = archHoles(b, arch);
  const hole = side ? back : front;
  const middle = side ? b.width - arch.u : arch.u;
  const { wide, crown: high, roof, jamb, mouth } = endOf(arch.end);
  const half = wide / 2;
  const floor = Math.max(...arch.floors);
  const crown = floor + high;
  const { stone, brick } = { stone: hexOf(surroundOf(b.colours.trim)), brick: b.walls.base === "brick" ? BURNT : RED };
  const both = (piece: (way: Way) => string, tint: string) => {
    for (const way of [-1, 1] as const) put(piece(way), [middle + way * half, floor, 0], tint);
  };
  const tints: Partial<Record<EndName, string>> = { brick, limestone: stone, timber: LARCH };
  const tint = tints[arch.end] ?? white;
  const from = mouth ? floor : crown - (roof === "vault" ? ARCH.rise : 0);
  put(kit.passageRing(arch.end), [middle, from, 0], tint);
  if (arch.end === "timber") both(kit.timberJamb, tint);
  if (arch.end === "limestone") both(kit.limestoneJamb, tint);
  if (!side) {
    const [street, court] = arch.floors;
    const level = (share: number) => street + (court - street) * share + OVER;
    pave(mesh, frame, middle, wide, b.depth, arch.edges);
    if (mouth) hall(site, arch, front, back);
    const paint = hexOf(colour(b.style?.sash ?? white));
    const inner = (piece: string, share: number, low: boolean) =>
      put(piece, [middle + (low ? -half : half), level(share), -share * b.depth], paint, { turn: low ? -90 : 90 });
    const low = arch.u > b.width / 2;
    inner(kit.passageDoor(), 0.3, low);
    if (arch.inside === "window") {
      inner(kit.passageWindow(), 0.62, low);
      put("geranium", [middle + (low ? 0.12 - half : half - 0.12), level(0.62) + WINDOW.low, -0.62 * b.depth], white);
    } else inner(kit.passageDoor(), 0.7, low);
    put(kit.pendant(), [middle, crown - 0.5, -b.depth / 2], white);
    if (roof === "beams") {
      const count = Math.round(b.depth / BEAMS);
      for (let k = 1; k < count; k++) put(kit.passageBeam(wide), [middle, crown, -(k * b.depth) / count], LARCH);
    }
  }
  const beside = jamb + 0.15;
  const taken = ({ u, y, width }: Opening) =>
    y < crown + 0.3 && u + width / 2 > hole.u[0] - beside && u - width / 2 < hole.u[1] + beside;
  const lining = LINING[arch.end] ?? SURE;
  return { holes: [{ ...hole, lining }], taken };
}
