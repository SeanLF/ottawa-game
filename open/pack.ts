/** Fills dist-public with every file the public page asks for, and nothing else: node open/pack.ts <folder of the data> [dist-public]. Build the page first with PUBLIC=1. Files are links to the originals, so they take no room. */
import { constants, copyFileSync, existsSync, linkSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, relative } from "node:path";
import looks from "../src/parts/looks.json" with { type: "json" };
import rows from "../src/houses/rows.json" with { type: "json" };
import { creditsOf, open, type Photo } from "./credits.ts";
import { leaks, secrets } from "./private.ts";
import { callsOf, namesIn, piecesOf, shapesIn } from "./wanted.ts";

const [grow = "", out = "dist-public"] = process.argv.slice(2), here = join(import.meta.dirname, "..");
if (!grow || basename(out) !== "dist-public" || !existsSync(join(out, "index.html"))) throw new Error("usage: PUBLIC=1 npx vite build && node open/pack.ts <folder of the data> [dist-public]");
const cache = join(grow, "cache"), city = join(cache, "city"), models = join(grow, "page/models"), MIB = 1048576, LARGEST = 25 * MIB, MOST = 20000, TEXT = new Set([".js", ".css", ".html", ".json", ".txt"]);
const LISTS = ["bridges", "drives", "frame", "indoor", "kinds", "names", "stairs", "through", "under", "walks"];
/** Never public, whoever names it: backups, the walk through photos, and house numbers under a licence that does not let them be passed on. */
const NEVER = /\.before-|^photo-walk|^addresses\.json$|^finds-homes-/;
/** Pictures that the build takes in under other names. The public code has none of them, so they lie on the site once more for tools/assets.ts. */
const PICTURES = ["src/chrome/scenes", "src/wheel/pictures", "src/wheel/scenes"];
/** What the public code has itself, or makes. files.json names all the rest. */
const OWN = /^(?:assets\/|(?:index|hop)\.html$|credits\.txt$|_headers$|files\.json$)/;
/** Shops of the map are called after people, and one of them may share a name with whoever builds the page. */
const SHOPS = /^(?:models\/finds-names-|tile\/|data\/names\.)/;
const read = (file: string): string => readFileSync(file, "utf8"), json = <T>(file: string): T => JSON.parse(read(file)) as T;
const files = (dir: string): string[] => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !f.name.startsWith(".")).map((f) => relative(dir, join(f.parentPath, f.name)));
const place = (to: string): string => { const at = join(out, to); mkdirSync(dirname(at), { recursive: true }); rmSync(at, { force: true }); return at; };
const link = (from: string, to: string): void => { const at = place(to); try { linkSync(from, at); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "EXDEV") throw e; copyFileSync(from, at, constants.COPYFILE_FICLONE); } };
const write = (to: string, text: string): void => writeFileSync(place(to), text);

const shapes: RegExp[] = [], known = new Set<string>(), learn = (text: string): void => { for (const name of namesIn(text)) known.add(name); }, spoken = (file: string): boolean => callsOf(file).some((name) => known.has(name)) || shapes.some((s) => s.test(`/${file}`));
for (const f of files(join(out, "assets"))) if (f.endsWith(".js")) { const code = read(join(out, "assets", f)); learn(code); shapes.push(...shapesIn(code)); }
for (const name of LISTS) { link(join(city, `${name}.json`), `data/${name}.json`); if (name === "indoor") learn(read(join(city, `${name}.json`))); }
const { prefix } = json<{ prefix: string }>(join(city, "tiles.json")), TILE = new RegExp(`^${prefix}_(-?\\d+)_(-?\\d+)\\.json$`), bare: string[] = [];
for (const f of readdirSync(cache)) {
  const [, i, j] = TILE.exec(f) ?? [], air = `a_${i}_${j}.jpg`;
  if (i === undefined) continue;
  link(join(cache, f), `tile/${i}/${j}.json`);
  if (existsSync(join(cache, air))) link(join(cache, air), `air/${i}/${j}.jpg`); else bare.push(`${i}/${j}`);
}
const faces = open(json<Photo[]>(join(city, "faces.json")));
write("data/faces.json", JSON.stringify(faces));
for (const { file } of faces) link(join(cache, "faces", file), `face/${file}`);
const days = readdirSync(join(city, "buses")).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort();
for (const day of days) link(join(city, "buses", day), `data/buses/${day}`);
write("data/buses/days.json", JSON.stringify(days));

const pieces = piecesOf(json(join(models, "far/pieces-3.json"))), left = new Set(files(models).filter((f) => !NEVER.test(basename(f)))), PARTS = /^kit\/parts-?(\d+)/;
const wanted = (f: string): boolean => (PARTS.test(f) ? Number(PARTS.exec(f)?.[1]) === looks.version : f.endsWith(".bin") && /^far\/(?:near|wide|square|yard)_/.test(f) ? pieces.has(basename(f)) || /^yard_.*-1\.bin$/.test(basename(f)) : spoken(`models/${f}`));
for (let more = true; more;) {
  more = false;
  for (const f of left) if (wanted(f)) { left.delete(f); more = true; link(join(models, f), `models/${f}`); if (f.endsWith(".json")) learn(read(join(models, f))); }
}
const silent: string[] = [];
for (const f of files(join(here, "public"))) if (f.startsWith("sounds/") && !spoken(f)) { silent.push(f); rmSync(join(out, f), { force: true }); } else link(join(here, "public", f), f);
write("credits.txt", creditsOf(read(join(here, "public/credits.txt")), faces, open((rows as { pictures: Photo[] }[]).flatMap((r) => r.pictures))));
link(join(here, "open/_headers"), "_headers");
for (const dir of PICTURES) for (const f of files(join(here, dir))) link(join(here, dir, f), `source/${dir}/${f}`);
write("files.json", JSON.stringify(Object.fromEntries(files(out).filter((f) => !OWN.test(f)).sort().map((f) => [f, statSync(join(out, f)).size]))));

const all = files(out).map((f) => ({ f, size: statSync(join(out, f)).size })).sort((a, b) => b.size - a.size), sum = all.reduce((n, a) => n + a.size, 0), mib = (n: number): string => `${(n / MIB).toFixed(1)} MiB`, by = new Map<string, [number, number]>();
for (const { f, size } of all) { const top = f.includes("/") ? f.split("/").slice(0, f.startsWith("models/") ? 2 : 1).join("/") : "(top)", key = extname(top) ? "models" : top, had = by.get(key) ?? [0, 0]; by.set(key, [had[0] + 1, had[1] + size]); }
console.log(`${all.length} files, ${mib(sum)}`);
for (const [name, [n, size]] of [...by].sort((a, b) => b[1][1] - a[1][1])) console.log(`  ${name.padEnd(16)} ${String(n).padStart(5)} ${mib(size).padStart(10)}`);
console.log("largest:");
for (const { f, size } of all.slice(0, 12)) console.log(`  ${mib(size).padStart(9)}  ${f}`);
console.log(`left out of the models: ${left.size} files; sounds nobody names: ${silent.length}; blocks without an air photo: ${bare.length}`);
if (process.env.LEFT) writeFileSync(process.env.LEFT, [...left, ...silent].sort().join("\n"));
const who = secrets(), told = all.flatMap(({ f }) => { const text = TEXT.has(extname(f)); return leaks(readFileSync(join(out, f), text ? "utf8" : "latin1"), text && !SHOPS.test(f) ? who : { words: [], loose: who.loose }).map((w) => `${f}: ${w}`); });
const wrong = [...(all[0].size > LARGEST ? [`${all[0].f} is over 25 MiB`] : []), ...(all.length > MOST ? [`more than ${MOST} files`] : []), ...told];
if (!read(join(out, "index.html")).includes("/assets/")) wrong.push("the page is not built");
for (const w of wrong.slice(0, 40)) console.error("STOP", w);
process.exitCode = wrong.length ? 1 : 0;
