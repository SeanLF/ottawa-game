import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";

const STAND_INS = `
run_checks() {
  [ ! -e broken ] && { [ -z "$APART" ] || [ ! -e first ] || [ ! -e second ]; }
}
ship_lanes() {
  echo "$*" >>"$workshop/shipped"
  git -C "$gpu" merge -q "$1"
}
`;

const practice = (t: TestContext, files: Record<string, string>) => {
  const root = mkdtempSync(join(tmpdir(), "land-")),
    env = {
      ...process.env,
      OTTAWA_WORKSHOP: root,
      TMPDIR: root,
      LAND_TEST: join(root, "stand-ins.sh"),
      LANDS: "",
      APART: "",
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_AUTHOR_NAME: "test",
      GIT_AUTHOR_EMAIL: "test@example.invalid",
      GIT_COMMITTER_NAME: "test",
      GIT_COMMITTER_EMAIL: "test@example.invalid",
    },
    folder = (lane: string): string => join(root, "lanes", lane),
    git = (lane: string, ...args: string[]): string =>
      execFileSync("git", ["-C", folder(lane), ...args], { env, encoding: "utf8" }).trim();
  t.after(() => rmSync(root, { recursive: true }));
  mkdirSync(join(root, "run/train"), { recursive: true });
  writeFileSync(env.LAND_TEST, STAND_INS);
  execFileSync("git", ["init", "-q", "-b", "main", folder("main")], { env });
  git("main", "commit", "-q", "--allow-empty", "-m", "start");
  git("main", "worktree", "add", "-q", "-b", "gpu", folder("gpu"));
  for (const [lane, file] of Object.entries(files)) {
    git("main", "worktree", "add", "-q", "-b", lane, folder(lane));
    writeFileSync(join(folder(lane), file), lane);
    git(lane, "add", "-A");
    git(lane, "commit", "-q", "-m", lane);
  }
  return {
    folder,
    waits: (lane: string) => writeFileSync(join(root, "run/train", lane), ""),
    land: (lane: string, more = {}) =>
      spawnSync("bash", [join(import.meta.dirname, "land.sh"), lane], {
        env: { ...env, ...more },
        encoding: "utf8",
        timeout: 60_000,
      }),
    live: (file: string): boolean => existsSync(join(folder("gpu"), file)),
    shipped: (): string[] =>
      existsSync(join(root, "shipped")) ? readFileSync(join(root, "shipped"), "utf8").trim().split("\n") : [],
    waiting: (lane: string): boolean => existsSync(join(root, "run/train", lane)),
    course: (): string => readFileSync(join(root, "run/course.tsv"), "utf8"),
  };
};

test("a lane goes out together with the lane that waits, and both are noted", (t) => {
  const shop = practice(t, { one: "first", two: "second" });
  shop.waits("two");
  const said = shop.land("one");
  assert.equal(said.status, 0, said.stdout + said.stderr);
  assert.deepEqual(shop.shipped(), ["one two"]);
  assert.deepEqual([shop.live("first"), shop.live("second"), shop.waiting("two")], [true, true, false]);
  assert.match(shop.course(), /\tone\+two\t/);
  const again = shop.land("two");
  assert.match(again.stdout, /two/);
});

test("lanes that fail only together: the first goes out alone and the other is not lost", (t) => {
  const shop = practice(t, { one: "first", two: "second" });
  shop.waits("two");
  const said = shop.land("one", { APART: "yes" });
  assert.equal(said.status, 0, said.stdout + said.stderr);
  assert.deepEqual(shop.shipped(), ["one"]);
  assert.deepEqual([shop.live("first"), shop.live("second")], [true, false]);
  assert.match(said.stdout, /together it failed/);
  assert.match(shop.course(), /\tone\t/);
});

test("a lane whose checks fail is refused and the live branch stays where it was", (t) => {
  const shop = practice(t, { one: "broken" }),
    said = shop.land("one");
  assert.equal(said.status, 1);
  assert.deepEqual([shop.shipped(), shop.live("broken")], [[], false]);
  assert.match(said.stdout, /not released; gpu is at/);
});

test("a lane that changes the same lines waits for its own turn", (t) => {
  const shop = practice(t, { one: "same", two: "same" });
  shop.waits("two");
  const said = shop.land("one");
  assert.equal(said.status, 0, said.stdout + said.stderr);
  assert.match(said.stdout, /two does not join one/);
  assert.deepEqual(shop.shipped(), ["one"]);
});

test("nothing starts for an unknown lane or one with changes that are not committed", (t) => {
  const shop = practice(t, { one: "first" });
  assert.match(shop.land("none").stdout, /no lane none/);
  writeFileSync(join(shop.folder("one"), "loose"), "");
  const said = shop.land("one");
  assert.equal(said.status, 1);
  assert.match(said.stdout, /not committed/);
});
