import assert from "node:assert/strict";
import { test } from "node:test";
import { withWorks } from "../furniture/works.ts";
import models from "../placed/models.json" with { type: "json" };
import { withSites } from "../sites/index.ts";
import { looksOf, placedIn, shapesIn, stocked } from "./drawn.ts";
import { type Fit, fitOf } from "./footprint.ts";
import known from "./footprint.json" with { type: "json" };

const stock = stocked(),
  away = stock ? false : "needs the city data",
  LEVELS = ["close", "near"];
const wrong = (fits: readonly (readonly [string, Fit | null])[]): string[] =>
  [...new Set(fits.flatMap(([name, fit]) => (fit && Math.max(fit.early, fit.into) > known.most ? [name] : [])))].sort();

test("every kind of furniture stops him where it is drawn, within 10 cm", { skip: away }, async () => {
  assert.ok(stock);
  const shapes = await shapesIn(stock.pack),
    fits = (withSites(withWorks(stock)).kinds ?? []).flatMap((kind) =>
      looksOf(kind, shapes).map((look) => [kind.name, fitOf(look)] as const),
    );
  assert.ok(fits.filter(([, fit]) => fit).length > 250);
  assert.deepEqual(wrong(fits), Object.keys(known.furniture));
});
test("every placed model stops him where it is drawn, within 10 cm", { skip: away }, async () => {
  const fits = await Promise.all(
    Object.keys(models).flatMap((name) =>
      LEVELS.map(async (level) => {
        const drawn = await placedIn(name, level);
        return [name, drawn && fitOf(drawn)] as const;
      }),
    ),
  );
  assert.ok(fits.length > 100);
  assert.deepEqual(wrong(fits), Object.keys(known.placed));
});
