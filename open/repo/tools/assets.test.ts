import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { bring, listOf, placeOf, siteOf } from "./assets.ts";

const hash = (text: string): string => createHash("sha256").update(text).digest("hex"),
  row = (path: string, text = "x"): string => `${hash(text)}  ${path}`;
const files: Record<string, string> = {
  "/models/a-close.glb": "a",
  "/tile/-3/4.json": "{}",
  "/source/src/wheel/pictures/axe.webp": "axe",
  "/sounds/bad.m4a": "changed",
};
const served = async (job: (site: string, root: string, asked: string[]) => Promise<void>): Promise<void> => {
  const asked: string[] = [],
    root = realpathSync(mkdtempSync(join(tmpdir(), "assets-"))),
    server = createServer((from, to) => {
      const url = from.url ?? "";
      asked.push(url);
      if (url === "/moved.json") to.writeHead(302, { location: "/tile/-3/4.json" }).end();
      else if (url in files) to.end(files[url]);
      else to.writeHead(404).end();
    });
  await new Promise<void>((done) => {
    server.listen(0, "127.0.0.1", done);
  });
  try {
    await job(`http://127.0.0.1:${(server.address() as AddressInfo).port}`, root, asked);
  } finally {
    server.close();
    rmSync(root, { recursive: true });
  }
};
test("files go into public, and pictures of the source into their three folders", () => {
  assert.equal(placeOf("models/kit/parts-20.json"), "public/models/kit/parts-20.json");
  assert.equal(placeOf("tile/-3/4.json"), "public/tile/-3/4.json");
  assert.equal(placeOf("source/src/chrome/scenes/old.webp"), "src/chrome/scenes/old.webp");
});
test("a hostile list is refused as a whole, before anything is asked for", () => {
  for (const path of [
    "../x",
    "../x.json",
    "models/../../x.json",
    "source/src/arrive.ts",
    "source/src/wheel/pictures/../../arrive.webp",
    "source/src/wheel/pictures/a.js",
    "source/package.json",
    "/etc/x",
    "/etc/x.json",
    "C:\\x.json",
    "models\\..\\x.json",
    "%2e%2e/x.json",
    ".git/x.json",
    "models/.x.json",
    "a//b.json",
    "x.js",
    "x.ts",
    "x.html",
    "x.sh",
    "x.map",
    "x.json.js",
    "models/a.glb/",
  ])
    assert.throws(() => listOf(`${row("models/a-close.glb", "a")}\n${row(path)}`), /not a place|not a checksum/, path);
  assert.throws(() => listOf("models/a.glb"), /not a checksum/);
  assert.throws(() => listOf(`${"0".repeat(63)}  models/a.glb`), /not a checksum/);
});
test("the page is asked over https, or on this machine", () => {
  assert.equal(siteOf("https://example.org/"), "https://example.org");
  assert.equal(siteOf("http://localhost:4173"), "http://localhost:4173");
  for (const address of ["http://example.org", "http://localhost.example.org", "file:///etc", "ftp://example.org"])
    assert.throws(() => siteOf(address), /only https/, address);
});
test("a file with another checksum, a redirect and a missing file are not written, and the rest comes", () =>
  served(async (site, root, asked) => {
    const list = listOf(
      [
        row("models/a-close.glb", "a"),
        row("tile/-3/4.json", "{}"),
        row("source/src/wheel/pictures/axe.webp", "axe"),
        row("sounds/bad.m4a", "good"),
        row("moved.json", "{}"),
        row("none.json"),
      ].join("\n"),
    );
    const lost = await bring(site, list, root);
    assert.deepEqual(lost.map((l) => l.split(":")[0]).sort(), ["moved.json", "none.json", "sounds/bad.m4a"]);
    assert.equal(readFileSync(join(root, "public/models/a-close.glb"), "utf8"), "a");
    assert.equal(readFileSync(join(root, "src/wheel/pictures/axe.webp"), "utf8"), "axe");
    assert.deepEqual(readdirSync(join(root, "public/sounds")), []);
    assert.ok(!existsSync(join(root, "public/moved.json")));
    asked.length = 0;
    writeFileSync(join(root, "public/models/a-close.glb"), "broken");
    assert.deepEqual(await bring(site, list.slice(0, 3), root), []);
    assert.deepEqual(asked, ["/models/a-close.glb"]);
  }));
test("nothing is written through a link", () =>
  served(async (site, root) => {
    const away = join(root, "away");
    mkdirSync(away);
    mkdirSync(join(root, "public/tile/-3"), { recursive: true });
    symlinkSync(away, join(root, "public/models"));
    symlinkSync(join(away, "x"), join(root, "public/tile/-3/4.json"));
    const lost = await bring(
      site,
      listOf([row("models/a-close.glb", "a"), row("tile/-3/4.json", "{}")].join("\n")),
      root,
    );
    assert.equal(lost.filter((l) => l.includes("a link stands in the way")).length, 2);
    assert.deepEqual(readdirSync(away), []);
  }));
