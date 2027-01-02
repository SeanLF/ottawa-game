import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, normalize, relative } from "node:path";

const git = (...args: string[]): string => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1e8 });
const folders: Record<string, string> = JSON.parse(readFileSync(new URL("moved.json", import.meta.url), "utf8"));
const ends = ["", ".ts", ".tsx", ".js", ".json", "/index.ts", "/index.tsx"];
const listed = new Set<string>(git("ls-files").split("\n"));

const places = new Set(Object.values(folders));
const prefixes = [...new Set([...Object.keys(folders), ...places])].sort((a, b) => b.length - a.length);
const moveOf = (path: string): string => {
  const prefix = prefixes.find((start) => path.startsWith(start));
  if (!prefix || places.has(prefix)) return path;
  return moveOf(folders[prefix] + path.slice(prefix.length));
};
const moves = Object.fromEntries(
  [...listed].filter((path) => moveOf(path) !== path).map((path) => [path, moveOf(path)]),
);
const back = Object.fromEntries(Object.entries(moves).map(([from, to]) => [to, from]));
const before = new Set(listed);
const dirs = new Set([...listed].flatMap((path) => path.split("/").map((_, k, all) => all.slice(0, k).join("/"))));
for (const [from, to] of Object.entries(moves)) {
  if (!existsSync(from)) continue;
  if (existsSync(to)) throw new Error(`${to} is taken`);
  mkdirSync(dirname(to), { recursive: true });
  renameSync(from, to);
}
git("add", "--all");

const found = (path: string) => ends.find((end) => before.has(path + end));
const dotted = (path: string) => (path.startsWith(".") ? path : `./${path}`);

const folder = (file: string, old: string, spec: string) => {
  const was = normalize(join(dirname(old), spec)).replace(/\/$/, "");
  if (!was || was.startsWith("..") || (!dirs.has(was) && (was.startsWith("src/") || !existsSync(was)))) return spec;
  return dotted(relative(dirname(file), moveOf(`${was}/`))) + (spec.endsWith("/") ? "/" : "");
};

const relinked = (file: string, whole: string) => {
  const old = back[file] ?? file;
  const text =
    old === file && !whole.includes("../")
      ? whole
      : whole.replace(/`(\.{1,2}\/[^`$\s]*\/)(?=\$\{)/g, (_, spec) => `\`${folder(file, old, spec)}`);
  return text.replace(
    /(["'`])(\.{1,2}\/[^"'`\s?$]*|@\/[^"'`\s?$]+)(\?[^"'`\s]*)?\1/g,
    (all, quote, spec, query = "") => {
      const alias = spec.startsWith("@/");
      const was = alias ? join("src", spec.slice(2)) : normalize(join(dirname(old), spec));
      const end = found(was);
      if (end === undefined) return alias ? all : `${quote}${folder(file, old, spec)}${query}${quote}`;
      const now = moves[was + end] ?? was + end;
      if (now === was + end && old === file) return all;
      const bare = end ? now.slice(0, -end.length) : now;
      const next = alias ? `@/${relative("src", bare)}` : dotted(relative(dirname(file), bare));
      return `${quote}${next}${query}${quote}`;
    },
  );
};

const named = (text: string) =>
  text.replace(/(?<![\w.-])src\/[\w-]+(?:\/[\w-]+)*(?:\.\w+)*(?![\w-])/g, (path) =>
    path.includes(".") ? moveOf(path) : moveOf(`${path}/`).slice(0, -1),
  );

let changed = 0;
for (const file of git("ls-files").split("\n")) {
  if (
    !/(\.(tsx?|mjs|cjs|js|css|html|py|sh|md|json|jsonc|ya?ml|toml)|^\.gitattributes|^\.gitignore|^mise-tasks\/.*)$/.test(
      file,
    )
  )
    continue;
  if (/^(package-lock|pnpm-lock|tools\/moved)/.test(file) || !existsSync(file)) continue;
  const text = readFileSync(file, "utf8");
  const next = named(/\.(tsx?|mjs|js|css|html)$/.test(file) ? relinked(file, text) : text);
  if (next === text) continue;
  writeFileSync(file, next);
  changed += 1;
}
console.log(`${changed} files changed`);
