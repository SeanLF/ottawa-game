import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const MOST = 25,
  LEAST = 6,
  SHARE = 0.6,
  commits = Number(process.argv[2] ?? 1500);
const moved: Record<string, string> = JSON.parse(readFileSync("tools/moved.json", "utf8")),
  now = (file: string): string => {
    const f = file.replace(/^"|"$/g, "").replace(/^(web|game)\//, "");
    return moved[f] ?? f;
  },
  areaOf = (file: string): string => file.split("/")[1];
const said = execFileSync(
    "git",
    ["log", "-n", String(commits), "--no-merges", "--format=format:%x00", "--name-only", "--", "src", "web", "game"],
    { encoding: "utf8", maxBuffer: 1e9 },
  ),
  count = <K>(map: Map<K, number>, key: K): void => {
    map.set(key, (map.get(key) ?? 0) + 1);
  };
const alone = new Map<string, number>(),
  pairs = new Map<string, number>();
let seen = 0;
for (const part of said.split("\0")) {
  const files = [...new Set(part.split("\n").filter(Boolean).map(now))]
    .filter((f) => f.startsWith("src/") && !f.includes(".test."))
    .sort();
  if (!files.length || files.length > MOST) continue;
  seen += 1;
  files.forEach((a, k) => {
    count(alone, a);
    for (const b of files.slice(k + 1)) if (areaOf(a) !== areaOf(b)) count(pairs, `${a} ${b}`);
  });
}
if (!seen) throw new Error("no commits to count");
console.log(`${seen} commits; src/main.ts in ${Math.round(((alone.get("src/main.ts") ?? 0) / seen) * 100)} %`);
[...pairs]
  .filter(([pair, n]) => n >= LEAST && n / Math.min(...pair.split(" ").map((f) => alone.get(f) ?? 1)) >= SHARE)
  .sort((a, b) => b[1] - a[1])
  .forEach(([pair, n]) => {
    console.log(`${n} ${pair}`);
  });
