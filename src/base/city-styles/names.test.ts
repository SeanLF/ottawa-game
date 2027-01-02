import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { STYLES } from "../contracts/city.ts";

const SRC = new URL("../../", import.meta.url),
  named = new RegExp(`(===|!==|includes\\() ?"(${[...STYLES, "nordic"].join("|")})"`),
  age = /\b(does\??\.as|as) === "old"/g;
const compares = (line: string): boolean => named.test(line.replace(age, ""));

test("no code outside src/base/city-styles asks what a city is called", () => {
  const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter(
    (f) => /\.tsx?$/.test(f) && !f.includes(".test.") && !f.startsWith("base/city-styles/"),
  );
  assert.ok(files.length > 1000);
  assert.deepEqual(
    files.flatMap((f) =>
      readFileSync(new URL(f, SRC), "utf8")
        .split("\n")
        .flatMap((line, n) => (compares(line) ? [`${f}:${n + 1}`] : [])),
    ),
    [],
  );
});
test("a person's age may still be asked, and nothing beside it on the same line", () => {
  assert.deepEqual(
    [
      'part?.does.as === "old"',
      'as === "old"',
      'does.as === "old" && style === "old"',
      'style !== "today"',
      'x.includes("nordic")',
    ].map(compares),
    [false, false, true, true, true],
  );
});
