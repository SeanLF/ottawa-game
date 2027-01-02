import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { LIST } from "./texture-list.ts";

test("every packed picture that the page asks for by name is on the list, once, with its colours read as they were packed", () => {
  const rows = new Map(LIST.map((row) => [row.id, row.colour])),
    asked = globSync("src/**/*.ts")
      .filter((file) => !file.endsWith(".test.ts"))
      .flatMap((file) =>
        [...readFileSync(file, "utf8").matchAll(/\bpacked(?:<[^>]+>)?\("([^"]+)", (true|false)/g)].map(
          ([, id, colour]) => [file, id, colour === "true"] as const,
        ),
      );
  assert.equal(rows.size, LIST.length);
  assert.ok(asked.length > 3);
  for (const [file, id, colour] of asked) assert.equal(rows.get(id), colour, `${file} asks for ${id}`);
});
