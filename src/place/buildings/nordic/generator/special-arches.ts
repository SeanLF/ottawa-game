import type { EndName } from "./arch-ends.ts";
import { ENDS } from "./arch-ends.ts";
import { wedge } from "./curved-loft.ts";
import type { Colour, Slot } from "./material-slots.ts";
import { shaded, tintOf } from "./material-slots.ts";
import type { Spot } from "./mesh-writer.ts";
import { KIT, Mesh } from "./mesh-writer.ts";

const FOOT = -0.6;
const chalk = tintOf("cut_stone", "#d9c9a8");
const sides = [-1, 1] as const;
const span = (way: 1 | -1, from: number, to: number): Spot => (way > 0 ? [from, to] : [-to, -from]);
type Course = { slot: Slot; tint: Colour };
type Ring = { line: Spot[]; tall: number; out: Spot; stone: (k: number) => Course };
function offset(line: Spot[], by: number): Spot[] {
  return line.map(([u, y], k) => {
    const [a, b] = [line[Math.max(0, k - 1)], line[Math.min(line.length - 1, k + 1)]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [u - ((b[1] - a[1]) / long) * by, y + ((b[0] - a[0]) / long) * by];
  });
}
function voussoirs(mesh: Mesh, { line, tall, out, stone }: Ring) {
  const outer = offset(line, tall);
  for (let k = 0; k < line.length - 1; k++) {
    const { slot, tint } = stone(k);
    wedge(mesh, slot, tint, KIT, [line[k], line[k + 1], outer[k + 1], outer[k]], out, 0.012);
  }
}
function roman() {
  const mesh = new Mesh();
  const { wide, crown, jamb } = ENDS.roman;
  const half = wide / 2;
  const spring = crown - half;
  const stones = 19;
  const line = Array.from({ length: stones + 1 }, (_, k): Spot => {
    const a = Math.PI * (k / stones - 0.5);
    return [half * Math.sin(a), spring + half * Math.cos(a)];
  });
  const middle = (stones - 1) / 2;
  voussoirs(mesh, {
    ...{ line, tall: 0.4, out: [0, 0.07] },
    stone: (k) => ({ slot: "cut_stone", tint: shaded(chalk, k === middle ? 1.04 : k % 2 ? 0.92 : 1) }),
  });
  for (const way of sides) {
    mesh.block("cut_stone", chalk, KIT, span(way, half - 0.05, half + jamb + 0.05), [spring - 0.16, spring], [0, 0.13]);
    for (let k = 0, top = spring - 0.16; top > FOOT; k++, top -= 0.36)
      mesh.block(
        "cut_stone",
        shaded(chalk, k % 2 ? 0.93 : 1),
        KIT,
        span(way, half, half + jamb),
        [top - 0.35, top],
        [0, 0.07],
        0.012,
      );
  }
  return mesh;
}
export const SPECIAL = { roman } satisfies Partial<Record<EndName, () => Mesh>>;
