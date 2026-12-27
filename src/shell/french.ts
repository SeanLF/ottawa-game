// @ts-nocheck
/** Lists the texts of the tables that have no French line yet: node src/shell/french.ts */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const book = JSON.parse(readFileSync("src/shell/fr.json", "utf8")),
  SPOKEN = new Set([
    "says",
    "title",
    "line",
    "reward",
    "about",
    "where",
    "how",
    "note",
    "group",
    "part",
    "touch",
    "slow",
    "one",
    "charge",
    "notice",
    "heard",
    "words",
  ]);
const files = execSync("git ls-files 'src/*.json'", { encoding: "utf8" })
  .trim()
  .split("\n")
  .filter(
    (f) =>
      !/src\/(old|neon|inside\/halls|inside\/art|embassies|houses|parts|sound|cover\/years|furniture\/works|events\/ribs)|fr\.json|papers\.json|sets\.schema/.test(
        f,
      ),
  );
const missing = new Map(),
  walk = (v, key, spoken, f) => {
    if (typeof v === "string") {
      if ((spoken || SPOKEN.has(key)) && /\p{L}{2}/u.test(v) && !(v in book) && !/^https?:|^[a-z-]+$/.test(v))
        missing.set(v, f);
    } else if (Array.isArray(v)) for (const x of v) walk(x, key, spoken, f);
    else if (v && typeof v === "object")
      for (const [k, x] of Object.entries(v)) walk(x, k, spoken || SPOKEN.has(key), f);
  };
for (const f of files) walk(JSON.parse(readFileSync(f, "utf8")), "", /lines\.json|about\.json|heckles/.test(f), f);
for (const [text, f] of missing) console.log(`${f}\t${text}`);
console.error(`${missing.size} without French`);
