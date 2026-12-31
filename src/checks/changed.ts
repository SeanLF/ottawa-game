import { execFileSync } from "node:child_process";

export type Change = [status: string, path: string];

const FOLLOWED = /^(src|open|functions|live|tools|bare|mirror|checks)\/.*[.](ts|tsx|js|mjs|cjs|json)$/,
  READ_ONLY = /[.]md$/,
  ROOTS = ["src", "open", "functions", "live", "tools"],
  READERS = "^(fs|fs/promises|child_process)$",
  CITY = "8318|process.env.CITY";

export const hides = (changes: readonly Change[]): boolean =>
  changes.some(([status, path]) => status === "D" || !(FOLLOWED.test(path) || READ_ONLY.test(path)));

const lines = (command: string, args: string[]): string[] =>
  execFileSync(command, args, { encoding: "utf8", maxBuffer: 1 << 28 })
    .split("\n")
    .filter(Boolean);

const cruised = (...args: string[]): string[] => {
  const out = execFileSync("npx", ["depcruise", ...args, "--config", ".dependency-cruiser.cjs", "-T", "json"], {
    encoding: "utf8",
    maxBuffer: 1 << 28,
  });
  return (JSON.parse(out) as { modules: { source: string }[] }).modules.map((m) => m.source);
};

const changesSince = (base: string): Change[] => [
  ...lines("git", ["diff", "--name-status", "--no-renames", base, "--"]).map((l) => l.split("\t") as Change),
  ...lines("git", ["ls-files", "--others", "--exclude-standard"]).map((path): Change => ["A", path]),
];

const picked = (base: string): string[] => {
  const changes = changesSince(base);
  if (!changes.length) return [];
  if (hides(changes)) return ["all"];
  const paths = new Set(changes.map(([, path]) => path)),
    reaches = [...[...paths].map((path) => `^${RegExp.escape(path)}$`), READERS].join("|"),
    tests = cruised(...ROOTS, "--reaches", reaches).filter((file) => /[.]test[.]tsx?$/.test(file)),
    served = cruised("src/server/serve.ts").some((file) => paths.has(file)),
    city = served ? lines("git", ["grep", "-lE", CITY, "--", "src/*.test.ts"]) : [];
  return [...new Set([...tests, ...city])].sort();
};

if (import.meta.main) for (const file of picked(process.argv[2] ?? "HEAD")) console.log(file);
