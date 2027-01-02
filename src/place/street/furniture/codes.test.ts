import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CLOTH, FLOOD, GLOW, PAINT, WOOD } from "./shape-primitives.ts";

const text = (file: string): string => readFileSync(new URL(file, import.meta.url), "utf8");
test("a flood lamp's code belongs to no other look, because the letters turned into walk signals", () => {
  const signs = text("../../rendering/signs.ts"),
    things = text("../../rendering/prop-material.ts"),
    walks =
      signs
        .match(/WALKS = \[([\d, ]+)\]/)?.[1]
        .split(",")
        .map(Number) ?? [],
    plate = Number(signs.match(/PLATE = (\d+)/)?.[1]),
    lens = Number(signs.match(/FIRST_LENS = (\d+)/)?.[1]),
    codes = Object.fromEntries(
      [...(things.match(/CODES = \{([^}]+)\}/)?.[1] ?? "").matchAll(/(\w+): (\d+)/g)].map((m) => [m[1], Number(m[2])]),
    );
  assert.equal(walks.length, 2);
  assert.equal(codes.flood, FLOOD);
  const { flood: _, ...others } = codes,
    taken = [...walks, plate, lens, lens + 1, lens + 2, PAINT, WOOD, CLOTH, GLOW, ...Object.values(others)];
  assert.ok(!taken.includes(FLOOD), `${FLOOD} is taken`);
});
