/** Fills dist-public with every file the public page asks for, and nothing else: node open/pack.ts <folder of the data> [dist-public]. Build the page first with PUBLIC=1. Files are links to the originals, so they take no room. */
import { privacyPage } from "./privacy.ts";
import {
  constants,
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, extname, join, relative } from "node:path";
import { gzipSync } from "node:zlib";
import own from "../src/you/parts.json" with { type: "json" };
import looks from "../src/parts/looks.json" with { type: "json" };
import songs from "../src/sound/music.json" with { type: "json" };
import rows from "../src/houses/rows.json" with { type: "json" };
import { creditsOf, open, type Photo } from "./credits.ts";
import { HOME as PACKED } from "../src/packed/home.ts";
import { PICTURES } from "./own.ts";
import { unpacked } from "../src/pistes/lines.ts";
import { type TrailCells, trailCells } from "../src/pistes/where.ts";
import { leaks, secrets } from "./private.ts";
import { callsOf, namesIn, piecesOf, shapesIn } from "./wanted.ts";

const [grow = "", out = "dist-public"] = process.argv.slice(2),
  here = join(import.meta.dirname, "..");
if (!grow || basename(out) !== "dist-public" || !existsSync(join(out, "index.html")))
  throw new Error("usage: PUBLIC=1 npx vite build && node open/pack.ts <folder of the data> [dist-public]");
const cache = join(grow, "cache"),
  city = join(cache, "city"),
  models = join(grow, "page/models"),
  MIB = 1048576,
  LARGEST = 25 * MIB,
  MOST = 20000,
  TEXT = new Set([".js", ".css", ".html", ".json", ".txt"]);
const LISTS = ["bridges", "drives", "frame", "indoor", "kinds", "names", "stairs", "through", "under", "walks"];
/** Never public, whoever names it: backups, the walk through photos, house numbers under a licence that does not let them be passed on, and songs whose rights are not sure everywhere. */
const HOME = new Set(
    Object.values(songs as Record<string, { id: string; home?: true }[]>)
      .flat()
      .filter((s) => s.home)
      .map((s) => `${s.id}.m4a`),
  ),
  NEVER = {
    test: (name: string): boolean =>
      /\.before-|^photo-walk|^addresses\.json$|^finds-homes-/.test(name) || HOME.has(name),
  };
/** Shops of the map are called after people, and one of them may share a name with whoever builds the page. */
const SHOPS = /^(?:models\/finds-names-|tile\/|data\/names\.)/;
const read = (file: string): string => readFileSync(file, "utf8"),
  json = <T>(file: string): T => JSON.parse(read(file)) as T;
const files = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && !f.name.startsWith("."))
    .map((f) => relative(dir, join(f.parentPath, f.name)));
const place = (to: string): string => {
  const at = join(out, to);
  mkdirSync(dirname(at), { recursive: true });
  rmSync(at, { force: true });
  return at;
};
const link = (from: string, to: string): void => {
  const at = place(to);
  try {
    linkSync(from, at);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EXDEV") throw e;
    copyFileSync(from, at, constants.COPYFILE_FICLONE);
  }
};
const write = (to: string, text: string): void => writeFileSync(place(to), text);

const shapes: RegExp[] = [],
  known = new Set<string>(),
  learn = (text: string): void => {
    for (const name of namesIn(text)) known.add(name);
  },
  spoken = (file: string): boolean =>
    callsOf(file).some((name) => known.has(name)) || shapes.some((s) => s.test(`/${file}`));
for (const f of files(join(out, "assets")))
  if (f.endsWith(".js")) {
    const code = read(join(out, "assets", f));
    learn(code);
    shapes.push(...shapesIn(code));
  }
for (const name of LISTS) {
  link(join(city, `${name}.json`), `data/${name}.json`);
  if (name === "indoor") learn(read(join(city, `${name}.json`)));
}
const { prefix } = json<{ prefix: string }>(join(city, "tiles.json")),
  TILE = new RegExp(`^${prefix}_(-?\\d+)_(-?\\d+)\\.json$`),
  bare: string[] = [];
for (const f of readdirSync(cache)) {
  const [, i, j] = TILE.exec(f) ?? [],
    air = `a_${i}_${j}.jpg`;
  if (i === undefined) continue;
  link(join(cache, f), `tile/${i}/${j}.json`);
  if (existsSync(join(cache, air))) link(join(cache, air), `air/${i}/${j}.jpg`);
  else bare.push(`${i}/${j}`);
}
const faces = open(json<Photo[]>(join(city, "faces.json")));
write("data/faces.json", JSON.stringify(faces));
for (const { file } of faces) link(join(cache, "faces", file), `face/${file}`);
const days = readdirSync(join(city, "buses"))
  .filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f))
  .sort();
for (const day of days) link(join(city, "buses", day), `data/buses/${day}`);
write("data/buses/days.json", JSON.stringify(days));

const lists = [...known].filter((n) => /^pieces-\d+\.json$/.test(n));
if (lists.length !== 1)
  throw new Error(`the page should name one list of the land around, not ${lists.join(", ") || "none"}`);
const pieces = piecesOf(json(join(models, "far", lists[0]))),
  left = new Set(files(models).filter((f) => !NEVER.test(basename(f)))),
  PARTS = /^kit\/parts-?(\d+)/;
const wanted = (f: string): boolean =>
  f.startsWith("menus/") ||
  f.startsWith(`${PACKED}/`) ||
  (PARTS.test(f)
    ? Number(PARTS.exec(f)?.[1]) === looks.version
    : f.endsWith(".bin") && /^far\/(?:near|wide|square|yard)_/.test(f)
      ? pieces.has(basename(f)) || /^yard_.*-1\.bin$/.test(basename(f))
      : spoken(`models/${f}`));
for (let more = true; more; ) {
  more = false;
  for (const f of left)
    if (wanted(f)) {
      left.delete(f);
      more = true;
      link(join(models, f), `models/${f}`);
      if (f.endsWith(".json")) learn(read(join(models, f)));
    }
}
const unmade = [...left].filter((f) => f.startsWith(`folk/${own.files}-`));
if (unmade.length)
  throw new Error(`he could not be put together without ${unmade.slice(0, 3).join(", ")} and ${unmade.length} in all`);
const silent: string[] = [];
for (const f of files(join(here, "public")))
  if (f.startsWith("sounds/") && !spoken(f)) {
    silent.push(f);
    rmSync(join(out, f), { force: true });
  } else link(join(here, "public", f), f);
write(
  "credits.txt",
  creditsOf(
    read(join(here, "public/credits.txt")),
    faces,
    open((rows as { pictures: Photo[] }[]).flatMap((r) => r.pictures)),
  ),
);
writeFileSync(join(out, "privacy.html"), privacyPage());
for (const f of ["_headers", "_routes.json", "404.html"]) link(join(here, "open", f), f);
for (const dir of PICTURES) for (const f of files(join(here, dir))) link(join(here, dir, f), `source/${dir}/${f}`);

/** Whoever is playing while a new version goes out still asks for scripts of the old one, so those stay beside the data for two weeks, but never more than MANY of them, the newest: a day of twenty releases left 5,121, and the host takes 20,000 files in all. */
const kept = join(grow, "../kept"),
  KEEPS = 14 * 86400e3,
  MANY = 2500,
  fresh = new Set(files(join(out, "assets")));
mkdirSync(kept, { recursive: true });
for (const f of fresh) {
  const to = join(kept, f);
  mkdirSync(dirname(to), { recursive: true });
  rmSync(to, { force: true });
  linkSync(join(out, "assets", f), to);
}
let older = 0;
const old = files(kept)
  .filter((f) => !fresh.has(f))
  .map((f) => ({ f, at: statSync(join(kept, f)).mtimeMs }))
  .sort((a, b) => b.at - a.at);
for (const [k, { f, at }] of old.entries()) {
  if (k >= MANY || Date.now() - at > KEEPS) rmSync(join(kept, f));
  else {
    link(join(kept, f), `assets/${f}`);
    older += 1;
  }
}
console.log(`scripts of older versions: ${older}`);

const paths = (id: string) => trailCells(unpacked(json<number[][]>(join(models, `${id}.json`))));
write("data/trail-cells.json", JSON.stringify({ pistes: paths("pistes"), rolls: paths("rolls") } satisfies TrailCells));
/** The host sends these binaries as-is. Keep their originals for clients that still ask for them. */
const gzipList: string[] = [],
  beforeGzip = files(out);
let slots = MOST - beforeGzip.length - 1;
for (const file of beforeGzip.sort()) {
  if (slots <= 0) break;
  if (!/\.(?:glb|bones|pose)$/.test(file)) continue;
  const raw = readFileSync(join(out, file)),
    smaller = gzipSync(raw);
  if (smaller.length > raw.length * 0.85) continue;
  // place unlinks any previous output before writing. The originals in grow are hard linked.
  writeFileSync(place(`${file}.gz`), smaller);
  gzipList.push(`/${file}`);
  slots -= 1;
}
write("data/binary-gzip.json", JSON.stringify(gzipList));
console.log(`${gzipList.length} binary gzip variants`);

const all = files(out)
    .map((f) => ({ f, size: statSync(join(out, f)).size }))
    .sort((a, b) => b.size - a.size),
  sum = all.reduce((n, a) => n + a.size, 0),
  mib = (n: number): string => `${(n / MIB).toFixed(1)} MiB`,
  by = new Map<string, [number, number]>();
for (const { f, size } of all) {
  const top = f.includes("/")
      ? f
          .split("/")
          .slice(0, f.startsWith("models/") ? 2 : 1)
          .join("/")
      : "(top)",
    key = extname(top) ? "models" : top,
    had = by.get(key) ?? [0, 0];
  by.set(key, [had[0] + 1, had[1] + size]);
}
console.log(`${all.length} files, ${mib(sum)}`);
for (const [name, [n, size]] of [...by].sort((a, b) => b[1][1] - a[1][1]))
  console.log(`  ${name.padEnd(16)} ${String(n).padStart(5)} ${mib(size).padStart(10)}`);
console.log("largest:");
for (const { f, size } of all.slice(0, 12)) console.log(`  ${mib(size).padStart(9)}  ${f}`);
console.log(
  `left out of the models: ${left.size} files; sounds nobody names: ${silent.length}; blocks without an air photo: ${bare.length}`,
);
if (process.env.LEFT) writeFileSync(process.env.LEFT, [...left, ...silent].sort().join("\n"));
const who = secrets(),
  told = all.flatMap(({ f }) => {
    const text = TEXT.has(extname(f));
    return leaks(
      readFileSync(join(out, f), text ? "utf8" : "latin1"),
      text && !SHOPS.test(f) ? who : { words: [], loose: who.loose },
    ).map((w) => `${f}: ${w}`);
  });
const wrong = [
  ...(all[0].size > LARGEST ? [`${all[0].f} is over 25 MiB`] : []),
  ...(all.length > MOST ? [`more than ${MOST} files`] : []),
  ...told,
];
for (const { f } of all) if (NEVER.test(basename(f)) || /^assets\/words-/.test(f)) wrong.push(`${f} may not go out`);
if (!read(join(out, "index.html")).includes("/assets/")) wrong.push("the page is not built");
for (const w of wrong.slice(0, 40)) console.error("STOP", w);
process.exitCode = wrong.length ? 1 : 0;
