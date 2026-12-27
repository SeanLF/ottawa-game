/** Writes the public code into dist-code, without models, sounds, pictures or anything private: node open/copy.ts [dist-code]. REPO is the address of the repository and SITE that of the page; both may be filled in later in package.json. */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { creditsOf, open, type Photo } from "./credits.ts";
import { closure } from "./graph.ts";
import { makers } from "./makers.ts";
import { OWN as MADE } from "./own.ts";
import { privacyPage } from "./privacy.ts";
import { listOf } from "./repo/tools/assets.ts";
import { leaks, secrets } from "./private.ts";

const root = join(import.meta.dirname, ".."),
  out = process.argv[2] ?? join(root, "dist-code");
if (basename(out) !== "dist-code") throw new Error("the folder has to be called dist-code");
const read = (file: string): string => readFileSync(join(root, file), "utf8"),
  PICTURE = /\.(?:webp|png|jpg|glb|m4a)$/,
  OWN = /^src\/server\/(?:serve|buses|afar)\.ts$|^src\/shell\/(?:door|put|mcp)\.ts$/;
/** Tests of what is not in the public code, or that need files which only the maker has. */
const HOME = new Set([
  "src/inside/passage.test.ts",
  "src/taking/garage.test.ts",
  "src/you/people.test.ts",
  "src/sound/credits.test.ts",
  "src/drink/rules.test.ts",
  "src/wild/wild.test.ts",
]);
const LEFT = /^\.\.|\(missing\)$/;
const bakes = makers(root);
mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) if (f !== ".git" && f !== "node_modules") rmSync(join(out, f), { recursive: true });
const write = (to: string, text: string): void => {
  mkdirSync(dirname(join(out, to)), { recursive: true });
  writeFileSync(join(out, to), text);
};

const tsconfig = JSON.parse(read("tsconfig.json")) as { compilerOptions: { jsxImportSource?: string } },
  jsx = tsconfig.compilerOptions.jsxImportSource?.replace(/^@\//, "src/");
const page = closure(root, [
    "src/arrive.ts",
    "src/page/chrome.css",
    "live/index.ts",
    ...(jsx ? [`${jsx}/jsx-runtime.ts`, `${jsx}/jsx-dev-runtime.ts`] : []),
  ]),
  gone = [...page].filter((f) => f.endsWith("(missing)") || OWN.test(f));
if (gone.length) throw new Error(`the page needs what may not go out: ${gone.join(", ")}`);
const tests = execFileSync(
    "git",
    ["-C", root, "ls-files", "--cached", "--others", "--exclude-standard", "src/*.test.ts"],
    { encoding: "utf8" },
  )
    .trim()
    .split("\n"),
  skipped: string[] = [],
  keep = new Set(page);
for (const t of tests) {
  const more = [...closure(root, [t], page)];
  if (
    HOME.has(t) ||
    more.some((f) => LEFT.test(f) || OWN.test(f) || bakes(f)) ||
    /(?:grow|builder)\/(?:page|cache)|from "vite"/.test(read(t))
  )
    skipped.push(t);
  else for (const f of more) keep.add(f);
}
const slipped = [...keep].filter((f) => !page.has(f) && bakes(f));
if (slipped.length) throw new Error(`scripts of the maker would go out: ${slipped.join(", ")}`);
for (const f of keep)
  if (f.startsWith("src/") && !PICTURE.test(f)) {
    mkdirSync(dirname(join(out, f)), { recursive: true });
    copyFileSync(join(root, f), join(out, f));
  }
write("src/houses/street.json", "[]\n");
for (const f of ["index.html", "components.json", "wrangler.jsonc"]) write(f, read(f));
write("public/hop.html", read("public/hop.html"));
write("public/_headers", read("open/_headers"));
write("public/_routes.json", read("open/_routes.json"));
write("public/privacy.html", privacyPage());
for (const f of [
  "favicon.svg",
  "favicon.ico",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable.png",
  "apple-touch-icon.png",
  "og.jpg",
  "manifest.webmanifest",
  "robots.txt",
  "sitemap.xml",
  "llms.txt",
  ".well-known/security.txt",
]) {
  const to = join(out, "public", f);
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(join(root, "public", f), to);
}
for (const f of ["tell.ts", "room.ts", "here.ts", "planes.ts", "weather.ts", "released.ts", "schema.sql"])
  write(`functions/${f}`, read(`functions/${f}`));
for (const f of ["index.ts", "room.ts", "cloudflare.d.ts", "middle.json", "wrangler.jsonc"])
  write(`live/${f}`, read(`live/${f}`));
const rows = JSON.parse(read("src/houses/rows.json")) as { pictures: Photo[] }[],
  shown = existsSync(join(root, "dist-public/data/faces.json"))
    ? (JSON.parse(read("dist-public/data/faces.json")) as Photo[])
    : [];
if (!shown.length) throw new Error("run open/pack.ts first: the credits name the photos that it kept");
write("public/credits.txt", creditsOf(read("public/credits.txt"), shown, open(rows.flatMap((r) => r.pictures))));
write("vite.config.ts", read("vite.open.ts").replace("as in open/_headers", "as in public/_headers"));
write(
  "tsconfig.json",
  `${JSON.stringify({ ...tsconfig, include: ["src", "tools", "functions", "live", "vite.config.ts"] }, null, 2)}\n`,
);
cpSync(join(root, "open/repo"), out, { recursive: true });
for (const f of ["README.md", "LICENSE", "LICENSES/MIT.txt", "CREDITS.md"]) write(f, read(f));
write(
  ".gitignore",
  `node_modules\n.vite\ndist-public\n.wrangler\n/public/*\n!/public/credits.txt\n!/public/hop.html\n!/public/privacy.html\n!/public/favicon.*\n!/public/icon-*.png\n!/public/apple-touch-icon.png\n!/public/og.jpg\n!/public/manifest.webmanifest\n!/public/robots.txt\n!/public/sitemap.xml\n!/public/llms.txt\n!/public/.well-known/\n!/public/_headers\n!/public/_routes.json\n/src/chrome/scenes/\n/src/wheel/pictures/\n/src/wheel/scenes/\n`,
);

const site = join(root, "dist-public"),
  assets = readdirSync(site, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => relative(site, join(f.parentPath, f.name)))
    .filter((f) => !MADE.test(f))
    .sort();
write(
  "assets.sha256",
  assets
    .map(
      (f) =>
        `${createHash("sha256")
          .update(readFileSync(join(site, f)))
          .digest("hex")}  ${f}\n`,
    )
    .join(""),
);
listOf(readFileSync(join(out, "assets.sha256"), "utf8"));
const files = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => relative(out, join(f.parentPath, f.name)))
    .filter((f) => !/^(?:\.git|node_modules)\//.test(f));
const all = files(out),
  pack = JSON.parse(read("package.json")) as Record<"dependencies" | "devDependencies", Record<string, string>>,
  said = all
    .filter((f) => /\.(?:tsx?|js|css|html)$/.test(f))
    .map((f) => readFileSync(join(out, f), "utf8"))
    .join("\n");
const exact = (names: string[]): Record<string, string> =>
  Object.fromEntries(
    names.map((n) => [n, (JSON.parse(read(`node_modules/${n}/package.json`)) as { version: string }).version]),
  );
const used = (name: string): boolean => new RegExp(`["']${name}(?:/[^"']*)?["']`).test(said),
  TOOLS = ["typescript", "vite", "@types/node", "@types/react", "@types/react-dom", "@types/three"],
  typed = (n: string): boolean => TOOLS.includes(n) || (n.startsWith("@types/") && used(n.slice(7)));
const runs = Object.keys(pack.dependencies).filter((n) => !typed(n) && used(n)),
  builds = [...Object.keys(pack.dependencies), ...Object.keys(pack.devDependencies)]
    .filter((n) => typed(n) || (n in pack.devDependencies && used(n)))
    .sort();
write(
  "package.json",
  `${JSON.stringify({ name: "ottawa", version: "1.0.0", private: true, type: "module", license: "AGPL-3.0-or-later", homepage: process.env.SITE ?? "", repository: process.env.REPO ?? "", engines: { node: ">=26" }, scripts: { dev: "vite", build: "vite build", preview: "vite preview", check: "tsc --noEmit", test: "node --test 'src/**/*.test.ts' 'tools/**/*.test.ts'", assets: "node tools/assets.ts" }, dependencies: exact(runs), devDependencies: exact(builds) }, null, 2)}\n`,
);

const who = secrets(),
  told = files(out).flatMap((f) => leaks(readFileSync(join(out, f), "utf8"), who, true).map((w) => `${f}: ${w}`)),
  size = files(out).reduce((n, f) => n + statSync(join(out, f)).size, 0);
console.log(
  `${files(out).length} files, ${(size / 1048576).toFixed(1)} MiB, ${tests.length - skipped.length} of ${tests.length} test files\nnot in it: ${skipped.join(" ")}\npackages left out: ${Object.keys(
    { ...pack.dependencies, ...pack.devDependencies },
  )
    .filter((n) => !runs.includes(n) && !builds.includes(n))
    .join(" ")}`,
);
for (const w of told) console.error("STOP", w);
process.exitCode = told.length ? 1 : 0;
