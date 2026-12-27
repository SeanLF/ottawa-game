import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, normalize, relative } from "node:path";

const git = (...args: string[]): string => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1e8 });
const moves: Record<string, string> = JSON.parse(readFileSync(new URL("moved.json", import.meta.url), "utf8"));
const back: Record<string, string> = Object.fromEntries(Object.entries(moves).map(([from, to]) => [to, from]));
const ends = ["", ".ts", ".tsx", ".js", ".json", "/index.ts", "/index.tsx"];
const listed = new Set<string>(git("ls-files").split("\n"));

const before = new Set([...listed].map((path) => back[path] ?? path));
for (const [from, to] of Object.entries(moves)) {
  if (!existsSync(from)) continue;
  if (existsSync(to)) throw new Error(`${to} is taken`);
  mkdirSync(dirname(to), { recursive: true });
  git("mv", from, to);
}

const found = (path: string) => ends.find((end) => before.has(path + end));
const dotted = (path: string) => (path.startsWith(".") ? path : `./${path}`);

const relinked = (file: string, text: string) => {
  const old = back[file] ?? file;
  return text.replace(
    /(["'`])(\.{1,2}\/[^"'`\s?$]+|@\/[^"'`\s?$]+)(\?[^"'`\s]*)?\1/g,
    (all, quote, spec, query = "") => {
      const alias = spec.startsWith("@/");
      const was = alias ? join("src", spec.slice(2)) : normalize(join(dirname(old), spec));
      const end = found(was);
      if (end === undefined) return all;
      const now = moves[was + end] ?? was + end;
      if (now === was + end && old === file) return all;
      const bare = end ? now.slice(0, -end.length) : now;
      const next = alias ? `@/${relative("src", bare)}` : dotted(relative(dirname(file), bare));
      return `${quote}${next}${query}${quote}`;
    },
  );
};

const named = (text: string) =>
  text.replace(
    /(?<![\w.-])(\/?)((?:src|tools|checks|open|mirror)\/[\w./-]*\.(?:worker\.ts|test\.ts|glsl\.js|tsx?|mjs|js|json|css))(?![\w-])/g,
    (all, slash, path) => (moves[path] ? slash + moves[path] : all),
  );

let changed = 0;
for (const file of git("ls-files").split("\n")) {
  if (!/\.(tsx?|mjs|cjs|js|css|html|py|sh|md|json|jsonc)$/.test(file)) continue;
  if (/^(package-lock|pnpm-lock|\.dependency-cruiser-known|tools\/moved)/.test(file) || !existsSync(file)) continue;
  const text = readFileSync(file, "utf8");
  const next = named(/\.(tsx?|mjs|js|css|html)$/.test(file) ? relinked(file, text) : text);
  if (next === text) continue;
  writeFileSync(file, next);
  changed += 1;
}
console.log(`${changed} files changed`);
