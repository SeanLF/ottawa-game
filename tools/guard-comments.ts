import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { parse } from "comment-parser";
import { parseSync } from "oxc-parser";

const directive =
  /^\s*(biome-ignore(-all|-start|-end)?\s|@ts-expect-error\b|@ts-(no)?check\b|@vitest-environment\s|\/\s*<reference\s)/;
const named = new Set(["param", "template", "typedef", "property", "prop", "callback"]);
const nameless = new Set(["type", "returns", "return", "this", "satisfies", "enum", "extends", "implements"]);

export function allowedScript(type: string, value: string): boolean {
  if (directive.test(value)) return true;
  if (type !== "Block" || !value.startsWith("*")) return false;
  const [block] = parse(`/*${value}*/`);
  if (!block || block.description || !block.tags.length) return false;
  return block.tags.every((t) => {
    if (t.tag === "import") return true;
    if (named.has(t.tag)) return !t.description;
    return nameless.has(t.tag) && !t.name && !t.description;
  });
}

const tokenize = `
import json, re, sys, tokenize
ok = re.compile(r"#\\s*(noqa\\b|type:\\s*ignore|ruff:|fmt:|pyright:)")
out = []
for path in sys.argv[1:]:
    with open(path, "rb") as f:
        for t in tokenize.tokenize(f.readline):
            if t.type == tokenize.COMMENT and not ok.match(t.string) and not (t.start[0] == 1 and t.string.startswith("#!")):
                out.append([path, t.start[0], t.string])
print(json.dumps(out))
`;

type Found = { path: string; line: number; text: string };

function scan(): Found[] {
  const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
    .split("\n")
    .filter((f) => /\.(cjs|mjs|js|tsx?|py|css)$/.test(f) && !f.startsWith("vendor/") && existsSync(f));
  const python = files.filter((f) => f.endsWith(".py"));
  const fromPython: [string, number, string][] = python.length
    ? JSON.parse(execFileSync("python3", ["-I", "-c", tokenize, ...python], { encoding: "utf8" }))
    : [];
  const fromScripts = files
    .filter((f) => !/\.(py|css)$/.test(f))
    .flatMap((path) => {
      const source = readFileSync(path, "utf8");
      return parseSync(path, source)
        .comments.filter((c) => !allowedScript(c.type, c.value))
        .map((c) => ({ path, line: source.slice(0, c.start).split("\n").length, text: c.value.trim() }));
    });
  const fromStyles = files
    .filter((f) => f.endsWith(".css"))
    .flatMap((path) => {
      const source = readFileSync(path, "utf8");
      return [...source.matchAll(/\/\*[\s\S]*?\*\//g)].map((c) => ({
        path,
        line: source.slice(0, c.index).split("\n").length,
        text: c[0],
      }));
    });
  return [
    ...fromStyles,
    ...fromScripts,
    ...fromPython.map(([path, line, text]) => ({ path, line, text: text.trim() })),
  ];
}

function main() {
  const { most }: { most: number } = JSON.parse(readFileSync("tools/unchecked.json", "utf8")),
    unchecked = execFileSync("git", ["grep", "-lE", "@ts-nocheck", "--", "*.ts", "*.tsx", ":!tools/guard-comments*"], {
      encoding: "utf8",
    })
      .trim()
      .split("\n").length;
  if (unchecked !== most) {
    console.error(
      unchecked > most
        ? `${unchecked} files switch the types off, ${most} allowed: give the new one its types.`
        : `${unchecked} files switch the types off: write that number into tools/unchecked.json.`,
    );
    process.exit(1);
  }
  const marked = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
    .split("\n")
    .filter((f) => /^src\/.*\.tsx?$/.test(f) && existsSync(f) && readFileSync(f, "utf8").includes("DynamicDrawUsage"));
  if (marked.length) {
    for (const f of marked) console.error(`${f}: DynamicDrawUsage: three.js sends a marked list whole every frame`);
    process.exit(1);
  }
  const found = scan();
  if (!found.length) return;
  for (const f of found) console.error(`${f.path}:${f.line}: comment: ${f.text.split("\n")[0].slice(0, 60)}`);
  console.error("No comments: the why goes in the commit message, a rule in a test or type.");
  process.exit(1);
}

if (import.meta.main) main();
