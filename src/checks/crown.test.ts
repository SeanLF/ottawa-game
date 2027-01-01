import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { read } from "three/examples/jsm/libs/ktx-parse.module.js";
import shapes from "../../public/trees/shapes.json" with { type: "json" };
import { KINDS } from "../green/kinds.ts";
import { details, type Form, forms, table } from "../green/stand.ts";
import { cards } from "../packed/cards.ts";
import rules from "./crown.json" with { type: "json" };
import { type Card, cardsOf, trianglesIn, type Seen, seenCrown } from "./crown.ts";

const fileOf = (name: string): string => fileURLToPath(new URL(`../../public/trees/${name}`, import.meta.url)),
  known: Partial<Record<Form, Partial<typeof rules.most>>> = rules.known,
  wideOf = (form: Form): number => shapes[KINDS.find((kind) => table.kinds[kind] === form)!].wide,
  leaf = (x: number, y: number, z: number, half = 0.05): Card => [
    [x - half, y - half, z],
    [x + half, y - half, z],
    [x + half, y + half, z],
    [x - half, y + half, z],
  ],
  ball = Array.from({ length: 1500 }, (_, k): Card => {
    const up = 1 - (2 * (k + 0.5)) / 1500,
      round = Math.sqrt(1 - up * up) * 0.3;
    return leaf(Math.cos(k * 2.4) * round, 0.6 + up * 0.3, Math.sin(k * 2.4) * round);
  });
const jumpOf = (near: Seen, far: Seen): number =>
  Math.max(Math.abs(far.top - near.top), Math.abs(far.wide / near.wide - 1), Math.abs(far.low - near.low));

test("a full crown has no gaps, a crown with a bite out of it has, and a tuft on a bare stem stands apart", () => {
  const whole = seenCrown(ball),
    bitten = seenCrown(ball.filter(([[x, y]]) => Math.abs(y - 0.5) > 0.14 || Math.abs(x + 0.05) > 0.17)),
    tufted = seenCrown([...ball, leaf(0, 1.1, 0)]);
  assert.ok(whole.gaps <= rules.most.gaps, `${whole.gaps}`);
  assert.ok(whole.apart <= rules.most.apart, `${whole.apart}`);
  assert.ok(bitten.gaps > rules.most.gaps, `${bitten.gaps}`);
  assert.ok(tufted.apart > rules.most.apart, `${tufted.apart}`);
});
for (const form of forms)
  test(`the crown of ${form} is full, in one piece and of one size at every distance`, async () => {
    const limit = { ...rules.most, ...known[form] },
      worst = { gaps: 0, apart: 0, jump: 0 };
    for (const variant of table.variants) {
      const levels = await Promise.all(
        details.map(async (level) =>
          seenCrown(await cardsOf(fileOf(`stand-${form}.glb`), `${variant}-${level}-leaf`, wideOf(form))),
        ),
      );
      for (const seen of levels) {
        worst.gaps = Math.max(worst.gaps, seen.gaps);
        worst.apart = Math.max(worst.apart, seen.apart);
        worst.jump = Math.max(worst.jump, jumpOf(levels[0], seen));
      }
    }
    for (const key of ["gaps", "apart", "jump"] as const)
      assert.ok(worst[key] <= limit[key], `${form} ${key} ${worst[key].toFixed(3)}, at most ${limit[key]}`);
  });
test("the maple draws no more triangles at any distance than the oak form that it took the place of", async () => {
  for (const variant of table.variants)
    for (const level of details)
      for (const part of ["leaf", "wood"]) {
        const [now, was] = await Promise.all(
          ["maple", "broad"].map((form) => trianglesIn(fileOf(`stand-${form}.glb`), `${variant}-${level}-${part}`)),
        );
        assert.ok(now <= was, `${variant} ${level} ${part}: ${now}, before ${was}`);
      }
});
test("the maple brings little to load and little to hold", () => {
  const held = cards.beside
    .map((name) => read(new Uint8Array(readFileSync(fileOf(`${name}.ktx2`)))))
    .flatMap(({ levels, pixelWidth }) => levels.map((_, k) => Math.ceil(Math.max(1, pixelWidth >> k) / 4) ** 2 * 16))
    .reduce((a, b) => a + b, 0);
  assert.ok(held <= rules.pictures, `${held}`);
  assert.ok(statSync(fileOf("stand-maple.glb")).size <= rules.model);
});
