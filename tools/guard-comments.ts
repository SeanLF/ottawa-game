import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parse } from "comment-parser";
import { parseSync } from "oxc-parser";

const directive =
  /^\s*(biome-ignore(-all|-start|-end)?\s|@ts-expect-error\b|@ts-check\b|@vitest-environment\s|\/\s*<reference\s)/;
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
    .filter((f) => /\.(cjs|mjs|js|tsx?|py)$/.test(f) && existsSync(f));
  const python = files.filter((f) => f.endsWith(".py"));
  const fromPython: [string, number, string][] = python.length
    ? JSON.parse(execFileSync("python3", ["-c", tokenize, ...python], { encoding: "utf8" }))
    : [];
  const fromScripts = files
    .filter((f) => !f.endsWith(".py"))
    .flatMap((path) => {
      const source = readFileSync(path, "utf8");
      return parseSync(path, source)
        .comments.filter((c) => !allowedScript(c.type, c.value))
        .map((c) => ({ path, line: source.slice(0, c.start).split("\n").length, text: c.value.trim() }));
    });
  return [...fromScripts, ...fromPython.map(([path, line, text]) => ({ path, line, text: text.trim() }))];
}

function before(path: string): string[] {
  try {
    const old = execFileSync("git", ["show", `HEAD:${path}`], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 1e8,
    });
    return old.split("\n").map((line) => line.trim());
  } catch {
    return [];
  }
}

function main() {
  const file = "tools/comments-most.json";
  const { most }: { most: number } = JSON.parse(readFileSync(file, "utf8"));
  const found = scan();
  if (process.argv.includes("--prune") && found.length < most) {
    writeFileSync(file, `${JSON.stringify({ most: found.length })}\n`);
    console.log(`the most is now ${found.length}, it was ${most}`);
    return;
  }
  if (found.length === most) return;
  if (found.length < most) {
    console.error(
      `${found.length} comments, ${most} allowed: run \`mise run check:comments -- --prune\` and commit it.`,
    );
    process.exit(1);
  }
  const changed = new Set(execFileSync("git", ["diff", "--name-only", "HEAD"], { encoding: "utf8" }).split("\n"));
  for (const path of changed) {
    const old = before(path);
    for (const f of found.filter((c) => c.path === path)) {
      const first = f.text.split("\n")[0].replace(/^\*/, "").trim();
      if (!old.some((line) => line.includes(first)))
        console.error(`${f.path}:${f.line}: comment: ${first.slice(0, 60)}`);
    }
  }
  console.error(
    `${found.length} comments, ${most} allowed: the why goes in the commit message, a rule in a test or type.`,
  );
  process.exit(1);
}

if (import.meta.main) main();
