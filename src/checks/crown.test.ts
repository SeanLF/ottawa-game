import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { read } from "three/examples/jsm/libs/ktx-parse.module.js";
import shapes from "../../public/trees/shapes.json" with { type: "json" };
import { KINDS } from "../green/kinds.ts";
import { details, type Form, forms, table } from "../green/stand.ts";
import { cards } from "../packed/cards.ts";
import grown from "../green/shape.json" with { type: "json" };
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
test("a crown that grows to a tip still has it far away", async () => {
  for (const [form, row] of Object.entries(grown))
    if ("tip" in row)
      for (const variant of table.variants)
        for (const level of details) {
          const { point } = seenCrown(
            await cardsOf(fileOf(`stand-${form}.glb`), `${variant}-${level}-leaf`, wideOf(form as Form)),
          );
          assert.ok(point <= rules.tip, `${form} ${variant} ${level} ${point.toFixed(3)}, at most ${rules.tip}`);
        }
});
for (const [form, former] of Object.entries(rules.was))
  test(`the ${form} draws no more triangles at any distance than the form that it took the place of`, async () => {
    for (const variant of table.variants)
      for (const level of details) {
        const [now, was] = await Promise.all(
          [form, former].map(async (name) => {
            const [leaf, wood] = await Promise.all(
              ["leaf", "wood"].map((part) => trianglesIn(fileOf(`stand-${name}.glb`), `${variant}-${level}-${part}`)),
            );
            return { leaf, all: leaf + wood };
          }),
        );
        assert.ok(now.leaf <= was.leaf && now.all <= was.all, `${variant} ${level}: ${now.all}, before ${was.all}`);
      }
  });
test("a grown form brings little to load, and its two pictures little to hold", () => {
  const heldBy = (leaf: string): number =>
    cards.beside
      .filter((name) => name.endsWith(`-${leaf}`))
      .map((name) => read(new Uint8Array(readFileSync(fileOf(`${name}.ktx2`)))))
      .flatMap(({ levels, pixelWidth }) => levels.map((_, k) => Math.ceil(Math.max(1, pixelWidth >> k) / 4) ** 2 * 16))
      .reduce((a, b) => a + b, 0);
  for (const leaf of new Set(cards.beside.map((name) => name.split("-")[1])))
    assert.ok(heldBy(leaf) <= rules.pictures, `${leaf} ${heldBy(leaf)}`);
  for (const form of Object.keys(grown)) assert.ok(statSync(fileOf(`stand-${form}.glb`)).size <= rules.model, form);
});
