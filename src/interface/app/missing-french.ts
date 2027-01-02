import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const book = JSON.parse(readFileSync("src/interface/app/fr.json", "utf8")),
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
      !/src\/(base\/sound|interface\/loading-screen\/years|life\/events\/ribs|place\/buildings\/(old-town|cyberpunk|interiors\/halls|interiors\/art|embassies|houses|landmarks)|place\/street\/furniture\/works)|fr\.json|papers\.json|sets\.schema/.test(
        f,
      ),
  );
const missing = new Map<string, string>(),
  walk = (v: unknown, key: string, spoken: boolean, f: string) => {
    if (typeof v === "string") {
      if ((spoken || SPOKEN.has(key)) && /\p{L}{2}/u.test(v) && !(v in book) && !/^https?:|^[a-z-]+$/.test(v))
        missing.set(v, f);
    } else if (Array.isArray(v)) for (const x of v) walk(x, key, spoken, f);
    else if (v && typeof v === "object")
      for (const [k, x] of Object.entries(v)) walk(x, k, spoken || SPOKEN.has(key), f);
  };
for (const f of files)
  walk(JSON.parse(readFileSync(f, "utf8")), "", /lines\.json|dialogue\.json|about\.json|heckles/.test(f), f);
for (const [text, f] of missing) console.log(`${f}\t${text}`);
console.error(`${missing.size} without French`);
