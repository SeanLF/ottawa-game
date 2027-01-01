import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const SETTINGS = "SHIP_LINK_PORT=1234\nSHIP_NEXT_PROJECT=example-preview\n";

const STUB = `#!/bin/sh
call="$(basename "$0") $*"
echo "$call" >>"$CALLS"
case "$call" in *"$FAIL"*) exit 1 ;; esac
`;

function workshop(settings: string) {
  const root = mkdtempSync(join(tmpdir(), "ship-")),
    gpu = join(root, "lanes/gpu"),
    link = join(root, "lanes/link"),
    calls = join(root, "calls"),
    env = {
      ...process.env,
      PATH: `${join(root, "bin")}:${process.env.PATH}`,
      OTTAWA_WORKSHOP: root,
      TMPDIR: join(root, "tmp"),
      CALLS: calls,
      HEAVY: "1",
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_AUTHOR_NAME: "test",
      GIT_AUTHOR_EMAIL: "test@example.invalid",
      GIT_COMMITTER_NAME: "test",
      GIT_COMMITTER_EMAIL: "test@example.invalid",
    },
    git = (folder: string, ...args: string[]) =>
      execFileSync("git", ["-C", folder, ...args], { env, encoding: "utf8" }).trim();
  for (const folder of ["bin", "tmp", "run", "lanes"]) mkdirSync(join(root, folder));
  cpSync(import.meta.dirname, join(root, "ship"), { recursive: true });
  writeFileSync(join(root, "ship/local.sh"), 'echo "local" >>"$CALLS"\n');
  writeFileSync(join(root, "ship.env"), settings);
  writeFileSync(calls, "");
  for (const name of ["mise", "node", "npx", "pnpm", "python3", "uv"]) {
    writeFileSync(join(root, "bin", name), STUB);
    chmodSync(join(root, "bin", name), 0o755);
  }
  execFileSync("git", ["init", "-q", "-b", "gpu", gpu], { env });
  git(gpu, "commit", "-q", "--allow-empty", "-m", "first");
  git(gpu, "worktree", "add", "-q", "-b", "link", link);
  git(gpu, "worktree", "add", "-q", "-b", "feature", join(root, "lanes/feature"));
  git(join(root, "lanes/feature"), "commit", "-q", "--allow-empty", "-m", "second");
  const first = git(link, "rev-parse", "HEAD");
  return {
    run: (script: string, fail = "nothing fails", ...args: string[]) =>
      spawnSync("sh", [join(root, "ship", script), ...args], {
        env: { ...env, FAIL: fail },
        encoding: "utf8",
        timeout: 60_000,
      }),
    calls: () => readFileSync(calls, "utf8"),
    live: () => git(link, "rev-parse", "HEAD") !== first,
    lane: () => existsSync(join(root, "lanes/feature")),
    ran: () => existsSync(join(root, "run/ship-times.jsonl")),
    script: (name: string) => readFileSync(join(root, "ship", name), "utf8"),
    rewriteOnMerge: (...names: string[]) => {
      const real = execFileSync("which", ["git"], { encoding: "utf8" }).trim(),
        writes = names.map((name) => `yes 'echo rewritten >>"$CALLS"' | head -400 >"${join(root, "ship", name)}"`);
      writeFileSync(
        join(root, "bin/git"),
        `#!/bin/sh\ncase " $* " in *" merge "*) ${writes.join("; ")} ;; esac\nexec ${real} "$@"\n`,
      );
      chmodSync(join(root, "bin/git"), 0o755);
    },
    remove: () => rmSync(root, { recursive: true, force: true }),
  };
}

const STEPS = [
  "tsc --noEmit",
  "node --test",
  "guard-comments",
  "check:imports",
  "vite build",
  "opens.py",
  "cities.py",
  "tools/memory.ts",
  "tools/robot.ts",
  "check:secrets",
  "check:ratchet",
];

for (const step of STEPS)
  test(`nothing is shipped when ${step} fails`, () => {
    const shop = workshop(SETTINGS),
      said = shop.run("ship.sh", step, "feature");
    assert.notEqual(said.status, 0, said.stdout + said.stderr);
    assert.match(said.stdout, /not shipped/);
    assert.ok(shop.calls().includes(step));
    assert.equal(shop.live(), false);
    assert.equal(shop.lane(), true);
    assert.doesNotMatch(shop.calls(), /^local$/m);
    shop.remove();
  });

test("the live lane takes the work when every step passes", () => {
  const shop = workshop(SETTINGS),
    said = shop.run("ship.sh", undefined, "feature");
  assert.equal(said.status, 0, said.stdout + said.stderr);
  assert.equal(shop.live(), true);
  assert.equal(shop.lane(), false);
  assert.match(shop.calls(), /^local$/m);
  for (const step of STEPS) assert.ok(shop.calls().includes(step), step);
  shop.remove();
});

test("a merge that rewrites the scripts does not change the run that is going", () => {
  const shop = workshop(SETTINGS);
  shop.rewriteOnMerge("ship.sh", "local.sh");
  const said = shop.run("ship.sh", undefined, "feature");
  assert.equal(said.status, 0, said.stdout + said.stderr);
  assert.match(shop.calls(), /^local$/m);
  assert.doesNotMatch(shop.calls(), /rewritten/);
  assert.match(shop.script("ship.sh"), /rewritten/);
  shop.remove();
});

for (const [script, name] of [
  ["ship.sh", "SHIP_LINK_PORT"],
  ["next.sh", "SHIP_NEXT_PROJECT"],
] as const)
  test(`${script} without ${name} stops before anything is changed`, () => {
    const shop = workshop(SETTINGS.replace(name, "OTHER")),
      said = shop.run(script, undefined, "feature");
    assert.notEqual(said.status, 0);
    assert.match(said.stderr, new RegExp(`${name} is not set`));
    assert.equal(shop.calls(), "");
    assert.equal(shop.live(), false);
    assert.equal(shop.lane(), true);
    assert.equal(shop.ran(), false);
    shop.remove();
  });
