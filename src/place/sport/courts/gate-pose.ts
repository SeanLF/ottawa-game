import { segmentSolid } from "../../../base/core/solid-volume.ts";
import type { Gate } from "./court-meshes.ts";
import rules from "./courts.json" with { type: "json" };

const gate = rules.gate;
export const gateLeaf = (dream: boolean) => ({
  wide: gate.wide - gate.clearance,
  tall: gate.tall[dream ? 1 : 0],
  thick: gate.thick[dream ? 1 : 0],
  sill: gate.sill,
});
export const gatePose = (g: Gate, open: number, dream: boolean) => {
  const half = gate.wide / 2,
    x = g.x - Math.cos(g.turn) * half,
    y = g.y - Math.sin(g.turn) * half,
    turn = g.turn - open * open * (3 - 2 * open) * gate.turn,
    { wide, tall, thick, sill } = gateLeaf(dream);
  const solid = segmentSolid([x, y], [x + Math.cos(turn) * wide, y + Math.sin(turn) * wide], thick / 2, {
    bottom: g.z + sill,
    top: g.z + tall + Math.max(thick, sill),
  });
  return { x, y, turn, solid };
};
