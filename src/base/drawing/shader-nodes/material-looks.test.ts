import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import table from "./material-looks.json" with { type: "json" };
import { look, lookOf, type Name } from "./material-looks.ts";

const good = table.snow;
test("a row with a missing, extra or wrong field is refused", () => {
  assert.ok(look.safeParse(good).success);
  const { least, ...short } = good;
  for (const bad of [
    short,
    { ...good, type: "snow" },
    { ...good, block: "points" },
    { ...good, mask: "star" },
    { ...good, opacity: 2 },
    { ...good, day: [1, 1] },
  ])
    assert.equal(look.safeParse(bad).success, false, JSON.stringify(bad));
});
const sources = globSync("src/**/*.ts", { exclude: ["src/**/*.test.ts"] }).map((file) => ({
    file,
    text: readFileSync(file, "utf8"),
  })),
  drawing = sources.filter(({ text }) =>
    /from "[./]*(?:base\/)?(drawing\/shader-nodes\/|\.\/)(billboard|ground-decal|beam)\.ts"/.test(text),
  ),
  calls = drawing.flatMap(({ file, text }) =>
    [...text.matchAll(/\b(billboard|patchOf|beam)\(\s*"([\w-]+)"/g)].map(([, block, name]) => ({
      file,
      block: (block === "patchOf" ? "patch" : block) as "billboard" | "patch" | "beam",
      name,
    })),
  );
test("every block call names a row of its block", () => {
  assert.ok(calls.length);
  for (const { file, block, name } of calls) {
    assert.ok(name in table, `${file} names no row: ${name}`);
    assert.doesNotThrow(() => lookOf(name as Name, block), file);
  }
});
test("every row is used", () => {
  assert.deepEqual(
    Object.keys(table).filter((name) => !drawing.some(({ text }) => text.includes(`"${name}"`))),
    [],
  );
});
