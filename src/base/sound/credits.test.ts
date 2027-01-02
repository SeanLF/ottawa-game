import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import raw from "./radio.json" with { type: "json" };

const [, music = ""] =
    /\nMusic\n([\s\S]*?)(?:\n\n|$)/.exec(
      readFileSync(new URL("../../../public/credits.txt", import.meta.url), "utf8"),
    ) ?? [],
  lines = music.split("\n");
test("every song that plays is credited with its author, its source and its licence", () => {
  for (const { title, author } of Object.values(raw).flat())
    assert.ok(
      lines.some(
        (l) => l.includes(title) && l.includes(`: ${author}, https://`) && /\((CC|.*public domain)[^)]*\)$/.test(l),
      ),
      `${title} by ${author}`,
    );
});
