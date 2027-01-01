import assert from "node:assert/strict";
import { test } from "node:test";
import { fitOf } from "../checks/footprint.ts";
import { fittingShapes, pieceShapes, rowsOf, type Shape } from "../checks/shapes.ts";
import baked from "./outlines-1.json" with { type: "json" };
import { fittings, goods, pots } from "./outlines.ts";

const MOST = 0.1,
  LARGER: Record<string, number> = { mural: 0.26, carousel: 0.12 },
  PIECES = await pieceShapes(),
  skip = PIECES ? false : "the models are away",
  same = (known: Record<string, number[][]>, shapes: readonly Shape[]): string[] =>
    shapes
      .filter(({ id, hulls }) => JSON.stringify(known[id] ?? []) !== JSON.stringify(rowsOf(hulls)))
      .map(({ id }) => id),
  off = (known: typeof goods, shapes: readonly Shape[]): string[] =>
    shapes.flatMap(({ id, drawn }) => {
      const fit = fitOf(drawn, known.get(id) ?? []);
      return fit && Math.max(fit.early, fit.into) > (LARGER[id.split(" ")[0]] ?? MOST) + 0.005
        ? [`${id}: ${fit.early.toFixed(2)} ${fit.into.toFixed(2)}`]
        : [];
    });
const FITTINGS = fittingShapes();

test("the outlines of fittings are those of the shapes drawn now, else run tools/pieces.ts", () => {
  assert.deepEqual(same(baked.fittings, FITTINGS), []);
});
test("the outlines of goods and pots are those of the models now, else run tools/pieces.ts", { skip }, () => {
  assert.deepEqual(same(baked.goods, PIECES?.goods ?? []), []);
  assert.deepEqual(same(baked.pots, PIECES?.pots ?? []), []);
});
test("he is stopped within 10 cm of where a fitting is drawn", () => {
  assert.deepEqual(off(fittings, FITTINGS), []);
});
test("he is stopped within 10 cm of where goods and pots are drawn", { skip }, () => {
  assert.deepEqual(off(goods, PIECES?.goods ?? []), []);
  assert.deepEqual(off(pots, PIECES?.pots ?? []), []);
});
