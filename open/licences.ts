import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

const ALLOWED: ReadonlySet<string> = new Set([
  "MIT",
  "ISC",
  "0BSD",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "Apache-2.0",
  "CC0-1.0",
  "Zlib",
]);
const SAID: Readonly<Record<string, string>> = { suncalc: "BSD-2-Clause" };
const KEPT = join(import.meta.dirname, "../LICENSES");

export interface Shipped {
  name: string;
  version: string;
  licence: string;
  text: string;
}
export const folderOf = (id: string): string | null =>
  /^\0?(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(id.replaceAll("\\", "/"))?.[1] ?? null;

const shippedOf = (folder: string): Shipped => {
  const pack = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as {
      name: string;
      version: string;
      license?: string;
    },
    texts = readdirSync(folder)
      .filter((f) => /^(?:licen[cs]e|copying|notice)(?:$|[._-])/i.test(f))
      .sort()
      .map((f) => readFileSync(join(folder, f), "utf8").trim()),
    kept = join(KEPT, `${pack.name.replace("/", "-")}.txt`);
  if (!texts.length && existsSync(kept)) texts.push(readFileSync(kept, "utf8").trim());
  return {
    name: pack.name,
    version: pack.version,
    licence: pack.license ?? SAID[pack.name] ?? "",
    text: texts.join("\n\n"),
  };
};
export const wrongIn = (all: readonly Shipped[]): string[] =>
  all.flatMap(({ name, licence, text }) => [
    ...(ALLOWED.has(licence) ? [] : [`${name}: ${licence || "no licence"} is not on the list in open/licences.ts`]),
    ...(text
      ? []
      : [`${name}: no licence text; put the one of its repository in LICENSES/${name.replace("/", "-")}.txt`]),
  ]);
export const pageOf = (all: readonly Shipped[]): string =>
  `Packages in this page and their licences\n\n${all
    .map(({ name, version, licence, text }) => `${name} ${version} (${licence})\n\n${text}\n`)
    .join(`\n${"=".repeat(72)}\n\n`)}`;

export const licences = (): { page: Plugin; worker: () => Plugin[] } => {
  const folders = new Set<string>();
  const collect = (bundle: Record<string, { type: string; modules?: Record<string, { renderedLength: number }> }>) => {
    for (const file of Object.values(bundle))
      for (const [id, { renderedLength }] of Object.entries(file.modules ?? {})) {
        const folder = renderedLength > 0 && folderOf(id);
        if (folder) folders.add(folder);
      }
  };
  return {
    worker: () => [{ name: "licences-worker", generateBundle: (_, bundle) => collect(bundle) }],
    page: {
      name: "licences",
      apply: "build",
      generateBundle(_, bundle) {
        collect(bundle);
        const all = [...new Map([...folders].map(shippedOf).map((s) => [`${s.name} ${s.version}`, s])).values()].sort(
            (a, b) => a.name.localeCompare(b.name),
          ),
          wrong = wrongIn(all);
        if (wrong.length) this.error(wrong.join("\n"));
        this.emitFile({ type: "asset", fileName: "licences.txt", source: pageOf(all) });
      },
    },
  };
};
