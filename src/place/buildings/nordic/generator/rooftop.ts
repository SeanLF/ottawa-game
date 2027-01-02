import type { Site } from "./build-site.ts";
import { GATE } from "./court-pieces.ts";
import type { Kit } from "./instanced-kit.ts";
import { hexOf, ROOF_SLOT, shaded, tintOf, wallSlot } from "./material-slots.ts";
import type { Point } from "./mesh-writer.ts";
import type { Roof } from "./roof.ts";
import { heightAt } from "./roof.ts";
import { MAST } from "./roof-pieces.ts";
import type { Stand } from "./rooftop-plan.ts";
import { turned } from "./rooftop-plan.ts";

const PIECES: Record<string, (kit: Kit) => string> = {
  terrace: (kit) => kit.terrace(),
  clothesPosts: (kit) => kit.clothesPosts(),
  hatch: (kit) => kit.hatch(),
  duct: (kit) => kit.duct(),
  unit: (kit) => kit.unit(),
  skylight: (kit) => kit.skylight(),
  fan: (kit) => kit.fan(),
  gasPipe: (kit) => kit.gasPipe(),
  turbine: (kit) => kit.turbine(),
  ventCap: (kit) => kit.ventCap(),
  ventLow: (kit) => kit.ventPipe(0.5),
  ventHigh: (kit) => kit.ventPipe(0.8),
  aerial: (kit) => kit.aerial(),
  dish: (kit) => kit.dish(),
  louvre: (kit) => kit.louvre(),
  roofWindow: (kit) => kit.roofWindow(),
  timberRail: (kit) => kit.timber("rail"),
  timberBed: (kit) => kit.timber("bed"),
  timberPergola: (kit) => kit.timber("pergola"),
  timberTub: (kit) => kit.timber("tub"),
  timberGate: (kit) => kit.timber("gate"),
  timberGateHead: (kit) => kit.timber("gate_head"),
  timberHeron: (kit) => kit.timber("leaf_heron"),
  timberSquirrel: (kit) => kit.timber("leaf_squirrel"),
  timberTreeRing: (kit) => kit.timber("tree_ring"),
  timberSign: (kit) => kit.timber("yard_sign"),
  pendant: (kit) => kit.pendant(),
  glasshouse: (kit) => kit.winterGarden(),
  stairHut: (kit) => kit.hut("metal_seam"),
};
export function addStands({ kit, put }: Site, stands: Stand[]) {
  for (const { piece, at, tint, ...way } of stands) put(PIECES[piece]?.(kit) ?? piece, at, tint, way);
}
export function addYard({ b, side, kit, put, street, fittings }: Site) {
  if (side) return;
  const scale = (b.style?.timber?.yard?.wide ?? GATE.wide) / GATE.wide;
  for (const { piece, u, out, up = 0, turn = 0, size = 1, tint = "#ffffff", kind } of fittings.yard) {
    const wide = piece.startsWith("timberGate") ? scale : size;
    const own = PIECES[piece]?.(kit);
    put(own ?? piece, [u, street(u, out) + up, out], tint, {
      turn,
      scale: [wide, size, size],
      ...(kind ? { kind } : {}),
    });
  }
}
export function addStacks({ b, kit, put, fittings }: Site, roof: Roof, fabric: string) {
  const { aerial, brick, stacks } = fittings.roof.chimneys;
  const [w, d] = [b.width / 2, b.depth / 2];
  const { x, z, depth, height } = b.topper;
  const mast = (px: number, y: number, pz: number, turn: number, yaw: number) => {
    const [dx, dz] = turned([0, 0, MAST.off], turn);
    const spot = (high: number): Point => [w - px - dx, high, -d - pz - dz];
    put(kit.mast(), spot(y), "#ffffff", { turn });
    put(kit.yagi(), spot(y + MAST.high - 0.1), "#ffffff", { yaw });
  };
  if (aerial !== null) mast(x, heightAt(b, roof, x, z) + height - 0.45, z + depth / 2, 180, aerial);
  const slot = b.walls.body === "brick" ? wallSlot("brick", b.colours.wall, fabric) : "brick_red";
  const tint = hexOf(shaded(tintOf(slot, brick ?? b.colours.wall), 0.92));
  for (const { side, at, back, foot, aerial: yaw } of stacks) {
    put(kit.stack(slot), [w - at, foot, -d - back], tint, { turn: 90 });
    if (yaw !== null) mast(at - Math.sign(at) * 0.29, foot + 1.35, back, side === 1 ? 270 : 90, yaw);
  }
}
export function addHut({ b, kit, put, fittings }: Site, foot: number, fabric: string) {
  const { x, z, width } = b.topper;
  const spot = [b.width / 2 - x, foot, -b.depth / 2 - z] as const;
  if (width < 3) return put(kit.tank(), spot, "#ffffff");
  const { tint, turn } = fittings.roof.hut;
  const brick = b.walls.body === "brick";
  const slot = brick ? wallSlot("brick", b.colours.wall, fabric) : ROOF_SLOT.seam;
  put(kit.hut(slot), spot, brick ? hexOf(tintOf(slot, b.colours.wall)) : tint, { turn });
}
