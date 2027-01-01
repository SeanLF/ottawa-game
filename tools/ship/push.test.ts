import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const ADDRESS = [192, 168, 1, 20].join("."),
  LINK = `https://box.example.${["ts", "net"].join(".")}/`;

function repository() {
  const root = mkdtempSync(join(tmpdir(), "push-")),
    main = join(root, "main"),
    origin = join(root, "origin.git"),
    env = {
      ...process.env,
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_AUTHOR_NAME: "test",
      GIT_AUTHOR_EMAIL: "test@example.invalid",
      GIT_COMMITTER_NAME: "test",
      GIT_COMMITTER_EMAIL: "test@example.invalid",
    },
    LEFT_OVER = { ...env, RANGE: "main..main" },
    git = (...args: string[]) => execFileSync("git", ["-C", main, ...args], { env, encoding: "utf8" }).trim(),
    commit = (text: string, message = "a change") => {
      writeFileSync(join(main, "notes"), text);
      git("add", "notes");
      git("commit", "-q", "--allow-empty", "-m", message);
    };
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", origin], { env });
  execFileSync("git", ["init", "-q", "-b", "main", main], { env });
  commit("first\n");
  git("remote", "add", "origin", origin);
  git("push", "-q", "origin", "main");
  git("checkout", "-q", "-b", "gpu");
  mkdirSync(join(main, "tools"));
  copyFileSync(join(import.meta.dirname, "push.sh"), join(root, "push.sh"));
  return {
    commit,
    mark: (attributes: string) => {
      writeFileSync(join(main, ".gitattributes"), attributes);
      git("add", ".gitattributes");
    },
    git,
    push: () => {
      git("checkout", "-q", "main");
      copyFileSync(join(root, "push.sh"), join(main, "tools/push.sh"));
      return spawnSync("bash", [join(main, "tools/push.sh")], { env: LEFT_OVER, encoding: "utf8", timeout: 60_000 });
    },
    published: () => execFileSync("git", ["-C", origin, "rev-parse", "main"], { env, encoding: "utf8" }).trim(),
    forced: () => existsSync(join(main, ".git/claude-review-force")),
    remove: () => rmSync(root, { recursive: true, force: true }),
  };
}

const passes: [string, (shop: ReturnType<typeof repository>) => void][] = [
  ["nothing new", () => {}],
  ["a harmless commit of two paragraphs", (shop) => shop.commit("harmless\n", "a change\n\nand why")],
];
for (const [name, make] of passes)
  test(`${name} passes`, () => {
    const shop = repository();
    make(shop);
    const said = shop.push();
    assert.equal(said.status, 0, said.stdout + said.stderr);
    assert.doesNotMatch(said.stdout, /STOP/);
    assert.equal(shop.published(), shop.git("rev-parse", "gpu"));
    assert.equal(shop.forced(), false);
    shop.remove();
  });

const stops: [string, RegExp, (shop: ReturnType<typeof repository>) => void][] = [
  [
    "an address added and then removed",
    /look at these lines/,
    (shop) => {
      shop.commit(`at ${ADDRESS}\n`);
      shop.commit("gone\n");
    },
  ],
  [
    "a private link in the second paragraph of a message",
    /look at these lines/,
    (shop) => shop.commit("harmless\n", `a change\n\nsee ${LINK}`),
  ],
  [
    "an address that only a merge commit holds",
    /look at these lines/,
    (shop) => {
      shop.git("checkout", "-q", "-b", "side");
      shop.commit("side\n");
      shop.git("checkout", "-q", "gpu");
      shop.git("merge", "-q", "--no-ff", "--no-commit", "side");
      shop.commit(`at ${ADDRESS}\n`);
      shop.commit("gone\n");
    },
  ],
  [
    "an address in a file marked -diff",
    /look at these lines/,
    (shop) => {
      shop.mark("notes -diff\n");
      shop.commit(`at ${ADDRESS}\n`);
    },
  ],
  [
    "a range that cannot be read",
    /cannot be read/,
    (shop) => {
      shop.commit("harmless\n");
      shop.git("update-ref", "-d", "refs/remotes/origin/main");
    },
  ],
];
for (const [name, why, make] of stops)
  test(`${name} stops the push`, () => {
    const shop = repository(),
      before = shop.published();
    make(shop);
    const said = shop.push();
    assert.notEqual(said.status, 0, said.stdout + said.stderr);
    assert.match(said.stdout, why);
    assert.equal(shop.published(), before);
    assert.equal(shop.forced(), false);
    shop.remove();
  });
