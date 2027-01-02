import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import shapes from "../../public/trees/shapes.json" with { type: "json" };
import body from "../base/core/hull-slicing.json" with { type: "json" };
import { liftOf, MARK } from "../place/nature/plants/tree-bases.ts";
import { details, forms, slotOf, table } from "../place/nature/plants/tree-forms.ts";
import { crownOf, KINDS } from "../place/nature/plants/tree-kinds.ts";
import { heightOf, type Round, trunksOf } from "../place/nature/plants/trunks.ts";
import known from "./footprint.json" with { type: "json" };
import { fitOf } from "./footprint.ts";
import { type Loop, stemIn } from "./stem.ts";

const SIDES = 48,
  STEP = 0.01,
  TOP = 0.5,
  SIZES = [
    [3.6, 1.3],
    [4.8, 2.3],
    [6, 1.9],
    [8, 2.5],
    [13, 4.3],
    [26, 5.5],
  ],
  heights = Array.from({ length: TOP / STEP }, (_, k) => (k + 0.5) * STEP);
const stems = (level: string): Promise<Loop[][]> =>
  Promise.all(
    table.variants.flatMap((variant) =>
      forms.map((form) =>
        stemIn(
          fileURLToPath(new URL(`../../public/trees/stand-${form}.glb`, import.meta.url)),
          `${variant}-${level}-wood`,
          heights,
        ),
      ),
    ),
  );
const ringOf = ({ x, y, r }: Round): [number, number][] =>
  Array.from({ length: SIDES }, (_, k) => {
    const a = (k / SIDES) * Math.PI * 2;
    return [r * Math.cos(a) - y, x + r * Math.sin(a)];
  });
const discs = (loops: readonly Loop[], at: (x: number, y: number, z: number) => number[]): number[] =>
  loops.flatMap(({ x, z, r }, n) =>
    Array.from({ length: SIDES }, (_, k) => {
      const rim = (q: number): number[] => {
        const a = (q / SIDES) * Math.PI * 2;
        return at(x + r * Math.cos(a), heights[n], z + r * Math.sin(a));
      };
      return [...at(x, heights[n], z), ...rim(k), ...rim(k + 1)];
    }).flat(),
  );
test("every tree stops him where its trunk is drawn, within 10 cm", async () => {
  const drawn = await stems(details[0]);
  for (const [type, kind] of KINDS.entries())
    for (const [n, [high, wide]] of SIZES.entries())
      for (const mark of Object.values(MARK)) {
        const x = type * 7 + n * 3,
          y = n * 5 + mark,
          turn = n + type,
          lift = liftOf(mark, high, shapes[kind].low),
          crown = crownOf(shapes[kind].wide, high, wide),
          rows = new Float32Array([x, y, 0, high, wide, turn, type * 2 + mark, 0]),
          trunks = trunksOf({ rows, type: new Uint8Array([type]), count: 1 }),
          c = Math.cos(turn) * crown,
          s = Math.sin(turn) * crown,
          at = Float32Array.from(
            discs(drawn[slotOf(kind, rows[0], rows[1])], (a, b, d) => [
              a * c - d * s,
              heightOf(b, { high, lift }),
              a * s + d * c,
            ]),
          ),
          fit = fitOf(
            [[{ at }, { out: 0, side: 0, up: 0, turn: 0, size: 1 }]],
            trunks.map((t) => ({
              bottom: body.low,
              top: body.head,
              ring: ringOf({ x: t.x - rows[0], y: t.y - rows[1], r: t.r }),
            })),
          );
        assert.ok(fit, `${kind} ${high}`);
        assert.ok(
          Math.max(fit.early, fit.into) <= known.most,
          `${kind} ${high} m: early ${fit.early.toFixed(2)}, into ${fit.into.toFixed(2)}`,
        );
      }
});
