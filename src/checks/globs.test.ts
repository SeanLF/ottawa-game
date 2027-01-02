import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import choices from "../play/character/parts.json" with { type: "json" };

const root = join(import.meta.dirname, "..");
test("a table of files is asked with the folder it was made with, because a moved page lost all its pictures", () => {
  for (const file of globSync("**/*.{ts,tsx}", { cwd: root }).filter((f) => !f.includes(".test."))) {
    const text = readFileSync(join(root, file), "utf8"),
      made = [...text.matchAll(/import\.meta\.glob[^(]*\(\s*"([^"*]*)/g)].map((m) => m[1]);
    for (const folder of made) assert.ok(existsSync(join(root, dirname(file), folder)), `${file} ${folder}`);
    if (made.length)
      for (const [, asked] of text.matchAll(/\[`(\.{1,2}\/[^`$]*)\$/g))
        assert.ok(made.includes(asked), `${file} asks for ${asked} in ${made.join(", ")}`);
  }
});
test("every face, hair and piece of clothing has its picture", () => {
  const has = (name: string) => assert.ok(existsSync(join(root, `play/character/pictures/${name}.webp`)), name);
  for (const kind of ["faces", "hairs", "tops", "trousers", "costumes-2", "outfits"])
    for (const body of ["man", "woman"]) has(`${kind}-${body}`);
  for (const body of ["man", "woman"] as const) has(choices.faces[body][0]);
});
