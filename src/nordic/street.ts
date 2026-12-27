import { layoutOf, USES } from "./gen/js/facade.js";
import { dressed } from "./gen/dress.ts";
import { fittingsOf } from "./gen/fittings.ts";
import { dressLots, LEFT, RIGHT, useRules } from "./gen/fronts.ts";
import { buildHouse } from "./gen/house.ts";
import { Kit } from "./gen/kit.ts";
import { sideFrame } from "./gen/roof.ts";
import { settled } from "./gen/slots.ts";
import type { Plot } from "./plots.ts";
import rules from "./rules.json" with { type: "json" };

export interface Lot extends Plot {
  floors: number;
  base: number;
}
useRules(rules as unknown as Parameters<typeof useRules>[0]);
const kit = new Kit(),
  CLUTTER = ["vent_", "roof_", "aerial", "anchor", "turbine"],
  MOST = 6000,
  TRADING = 99,
  FOOT = -0.6;
export const pieces = kit.pieces;

export const dress = (row: readonly Lot[]) => {
  const n = row.length,
    list = (make: (p: Lot, k: number) => number) => Float32Array.from(row, make),
    bytes = (make: (p: Lot, k: number) => number) => Uint8Array.from(row, make);
  let along = row[0].x;
  const lots = {
    n,
    x: list((p) => {
      const at = along + p.width / 2;
      along += p.width + 0.02;
      return at;
    }),
    z: list(() => -row[0].y),
    l: list((p) => p.width),
    d: list((p) => p.depth),
    sin: new Float32Array(n),
    cos: new Float32Array(n).fill(1),
    floors: bytes((p) => p.floors),
    fabric: new Uint8Array(n),
    use: bytes((p) => USES.indexOf(p.seed % 4 ? "shop" : "home")),
    front: bytes((p) => (p.start ? RIGHT : 0) | (p.end ? LEFT : 0)),
    seed: bytes((p) => p.seed),
    block: new Uint16Array(n),
    cells: [],
    origin: [0, 0],
  };
  const city = dressLots(
    lots as unknown as Parameters<typeof dressLots>[0],
    [],
    () => true,
    () => 0,
    () => true,
  );
  return row.map((lot, i) => {
    const style = city.styles.get(i);
    if (!style) throw new Error(`no style for the plot at ${lot.x}, ${lot.y}`);
    const plain = dressed(settled(layoutOf(city.lots, i, city.fabrics)), style),
      b = { ...plain, fittings: fittingsOf(plain) };
    const make = () => {
      const made = buildHouse(
        { b, fabric: style.variant, foot: FOOT, street: () => 0, signs: [], trading: TRADING },
        kit,
      );
      return {
        mesh: made.mesh,
        placed: made.placed.filter((p) => pieces.has(p.mesh) && !CLUTTER.some((w) => p.mesh.startsWith(w))),
      };
    };
    const heavy = (h: ReturnType<typeof make>) =>
      h.placed.reduce((sum, c) => sum + (pieces.get(c.mesh)?.triangles ?? 0), h.mesh.triangles) > MOST;
    let built = make();
    if (heavy(built)) {
      b.window = { ...b.window, bars: 0 };
      built = make();
    }
    return {
      lot,
      b,
      style,
      mesh: built.mesh,
      copies: built.placed.map((p) => ({ ...p, frame: sideFrame(b, p.side) })),
    };
  });
};
export type Dressed = ReturnType<typeof dress>[number];
