import { existsSync, globSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

const SAYS = /(?:from\s*|import\s*\(?\s*|new URL\(\s*)["'](\.[^"']+)["']/g,
  GLOBS = /import\.meta\.glob(?:<[^>]*>)?\("(\.[^"]+)"/g,
  ENDS = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"],
  CODE = /\.(?:[jt]sx?|mjs)$/;
/** The files a file speaks of: what it imports, types too, its workers, and what it reads from beside itself. */
const nextOf = (root: string, file: string): string[] => {
  if (!CODE.test(file)) return [];
  const out = new Set<string>(),
    text = readFileSync(join(root, file), "utf8");
  for (const [, all] of text.matchAll(GLOBS))
    for (const f of globSync(normalize(join(dirname(file), all)), { cwd: root })) out.add(f);
  for (const [, to] of text.matchAll(SAYS)) {
    if (to.endsWith("/")) continue;
    const at = normalize(join(dirname(file), to.replace(/\?.*$/, ""))),
      found = ENDS.map((e) => at + e).find((f) => existsSync(join(root, f)) && statSync(join(root, f)).isFile());
    out.add(found ?? `${at} (missing)`);
  }
  return [...out];
};
export const closure = (root: string, from: readonly string[], known: ReadonlySet<string> = new Set()): Set<string> => {
  const all = new Set<string>(),
    todo = [...from];
  for (let f = todo.pop(); f !== undefined; f = todo.pop()) {
    if (all.has(f) || known.has(f)) continue;
    all.add(f);
    if (!f.endsWith("(missing)")) todo.push(...nextOf(root, f));
  }
  return all;
};
