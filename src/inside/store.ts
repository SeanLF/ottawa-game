import { type Block, STORE } from "./department.ts";
import type { Put } from "./furnish.ts";
import type { Segment } from "./plan.ts";
import type { Shell, Spot, Tint } from "./shell.ts";

const EDGE = 0.02,
  GLOW = 0.14,
  NAME = 0.24,
  NONE: [number, number][] = [
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
  ],
  WHITE: Tint = [0.95, 0.92, 0.86];
type Parts = Record<"wood" | "tile" | "wall" | "shop" | "ceiling" | "lamp" | "frame", Shell>;
export interface Named {
  seg: Segment;
  out: [number, number];
  at: [number, number];
  low: number;
  high: number;
  room: number;
  name: string;
  kind: string;
  pale: boolean;
  plain: boolean;
  size: number;
}
/** The floor of every department, a lower ceiling with a soft light round it over its block, the columns, and the names of the departments. */
export const store = (
  all: readonly Block[],
  floor: number,
  top: number,
  light: Tint,
  wood: Tint,
  lay: number,
  shells: Parts,
  columns: readonly Pick<Put, "x" | "y" | "turn">[],
): Named[] => {
  const post: Tint = all[0].own.field === "none" ? [wood[0] * 1.5, wood[1] * 1.5, wood[2] * 1.5] : WHITE,
    low = floor + STORE.field,
    signs: Named[] = [],
    glow: Tint = [light[0] * 1.9, light[1] * 1.9, light[2] * 1.9];
  for (const b of all) {
    const [kind, tint] = b.own.floor,
      slats = b.own.field === "slats",
      face: Tint = slats ? wood : WHITE;
    for (const p of b.plates) {
      shells[kind === "carpet" ? "wall" : kind].plate(p, floor + 0.006 + EDGE / 4, true, tint);
      if (b.own.field === "none") continue;
      if (slats) shells.ceiling.plate(p, low, false, [1, 1, 1], 1, lay);
      else shells.shop.plate(p, low, false, WHITE);
    }
    if (b.own.field === "none") continue;
    for (const {
      seg: [ax, ay, bx, by],
      out: [nx, ny],
    } of b.edges) {
      shells.wall.wall([ax, ay, bx, by], low, top, face, false);
      const z = top - 0.006,
        q = (x: number, y: number, out: number): Spot => [x + nx * out, y + ny * out, z];
      shells.lamp.quad([q(ax, ay, EDGE), q(bx, by, EDGE), q(bx, by, GLOW), q(ax, ay, GLOW)], NONE, glow);
    }
    if (!b.first) continue;
    const c = Math.cos(b.turn),
      s = Math.sin(b.turn),
      ring = b.plates.flatMap((p) => p.outer),
      ahead = Math.max(...ring.map(([x, y]) => (x - b.at[0]) * c + (y - b.at[1]) * s)),
      at: [number, number] = [b.at[0] + c * ahead, b.at[1] + s * ahead],
      half = 2;
    signs.push({
      seg: [at[0] - s * half, at[1] + c * half, at[0] + s * half, at[1] - c * half],
      out: [c, s],
      at,
      low,
      high: top,
      room: half * 2,
      name: b.own.name,
      kind: "department_store",
      pale: !slats,
      plain: true,
      size: NAME,
    });
  }
  for (const { x, y, turn } of columns) {
    const c = Math.cos(turn),
      s = Math.sin(turn),
      h = STORE.column / 2,
      box = (half: number, z0: number, z1: number, tint: Tint): void => {
        shells.frame.box([x - c * half, y - s * half, x + c * half, y + s * half], z0, z1, half * 2, tint);
      };
    box(h, floor, top, post);
    box(h + 0.03, floor, floor + 0.14, wood);
    box(h + 0.015, floor + 1.1, floor + 1.14, wood);
  }
  return signs;
};
