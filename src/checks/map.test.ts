import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = join(import.meta.dirname, "..", ".."),
  src = join(root, "src"),
  read = (file: string) => readFileSync(join(root, file), "utf8"),
  config = read(".dependency-cruiser.cjs"),
  found = /const LAYERS = (\{[\s\S]*?\n\});/.exec(config),
  layers = Function(`return ${found?.[1]}`)() as Record<string, string[]>,
  folders = readdirSync(src, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort(),
  outside = folders.filter((name) => !Object.values(layers).flat().includes(name)),
  map = read("src/README.md"),
  rowsIn = (section: string): string[] => {
    const heading = `## ${section}\n`,
      start = map.indexOf(heading);
    assert.ok(start >= 0, `missing section ${section}`);
    const rest = map.slice(start + heading.length),
      end = rest.search(/\n## /),
      body = end < 0 ? rest : rest.slice(0, end);
    return body.split("\n").filter((line) => /^\| `[^`]+` *\|/.test(line));
  },
  first = (row: string): string => /^\| `([^`]+)` *\|/.exec(row)?.[1] ?? "";

test("every folder has exactly one row under its layer", () => {
  const seen = new Map<string, string>();
  for (const name of Object.keys(layers))
    for (const row of rowsIn(name)) {
      const folder = first(row);
      assert.ok(!seen.has(folder), `${folder} appears twice`);
      seen.set(folder, name);
    }
  for (const row of rowsIn("Outside the page")) {
    const folder = first(row);
    assert.ok(!seen.has(folder), `${folder} appears twice`);
    seen.set(folder, "Outside the page");
  }
  for (const folder of folders) {
    const expected = outside.includes(folder)
      ? "Outside the page"
      : Object.keys(layers).find((name) => layers[name].includes(folder));
    assert.equal(seen.get(folder), expected, `${folder} is under ${seen.get(folder)} instead of ${expected}`);
  }
  for (const folder of seen.keys()) assert.ok(folders.includes(folder), `${folder} has a row but no folder`);
});

test("every linked file exists", () => {
  for (const match of map.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const link = match[1];
    assert.ok(!link.startsWith("/") && !link.includes(".."), `${link} leaves the page`);
    assert.ok(existsSync(join(src, link)), `${link} does not exist`);
  }
});

test("every helper export exists in its file", () => {
  const heading = "## Before you write a helper\n",
    start = map.indexOf(heading);
  assert.ok(start >= 0, "missing helper section");
  const body = map.slice(start + heading.length),
    table = body
      .split("\n")
      .filter((line) => /^\| .* \| .* \| .* \|$/.test(line))
      .slice(2),
    named = /`([^`]+)`/g;
  assert.ok(table.length > 0, "helper table is empty");
  for (const row of table) {
    const cells = row
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
      exports = [...cells[1].split("<br>")[0].matchAll(named)].map((match) => match[1]),
      file = /\[[^\]]*\]\(([^)]+)\)/.exec(cells[2])?.[1];
    assert.ok(file, `no file in helper row ${row}`);
    assert.ok(existsSync(join(src, file)), `${file} does not exist`);
    const text = read(`src/${file}`);
    for (const name of exports)
      assert.match(
        text,
        new RegExp(
          `export\\s+(?:async\\s+)?(?:function|const|class|let|type|interface|enum)\\s+${name}\\b|export\\s*\\{[^}]*\\b${name}\\b`,
        ),
        `${name} is not exported by ${file}`,
      );
  }
});
