import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import icons from "../src/interface/hud/icons.json" with { type: "json" };
import { HOLDS } from "../src/play/games/zombies/hand-grips.ts";
import { creditsOf, open } from "./credits.ts";
import { closure } from "./graph.ts";
import { headersFor, rulesOf } from "./headers.ts";
import { folderOf, pageOf, wrongIn } from "./licences.ts";
import { leaks } from "./private.ts";
import { absent, callsOf, type Listed, namesIn, piecesOf, shapesIn } from "./wanted.ts";

const asks = (code: string, file: string): boolean => {
  const known = new Set(namesIn(code));
  return callsOf(file).some((n) => known.has(n)) || shapesIn(code).some((s) => s.test(`/${file}`));
};
test("a file is wanted when the page speaks its name, whole or without its level and its body", () => {
  for (const [code, file, yes] of [
    ["x=`me-4`", "models/folk/me-4.bones", true],
    ["x=`me-4`", "models/folk/me-3.bones", false],
    ['{"id":"Male_Adult_01"}', "models/folk/Male_Adult_01-near.glb", true],
    ["x=`coat-3`", "models/folk/Male_Adult_01-coat-3-far.glb", true],
    ["x=`coat-3`", "models/folk/Male_Adult_01-coat-2-far.glb", false],
    ['["sari-1"]', "models/folk/Female_Adult_09-sari-1-coat-near.glb", true],
    ['{"files":"face-3"}', "models/folk/face-3-Male_Adult_01.glb", true],
    ['{"files":"face-3"}', "models/folk/face-2-Male_Adult_01.glb", false],
    ['{"files":"head-1"}', "models/folk/head-1-Female_Adult_09.ktx2", true],
    ['{"files":"you-2"}', "models/folk/you-2-Male_Turban-3.glb", true],
    ["x=`undead-5`", "models/folk/undead-5-Female_Child.pose", true],
    ['{"title":"Harbor","id":"harbor"}', "models/music/harbor.m4a", true],
    ['{"clips":{"roof":-18}}', "sounds/said-roof.m4a", true],
    ['{"fr":{"clips":{"roof":-19}}}', "sounds/said-fr-roof.m4a", true],
    ['{"fr":{"clips":{"roof":-19}}}', "sounds/said-fr-absent.m4a", false],
  ] as const)
    assert.equal(asks(code, file), yes, file);
});
test("an address that is put together from parts asks for every file of its shape", () => {
  const code =
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the test feeds template placeholders to the parser
    "fetch(`/models/folk/${e}-gear.json`);load(`/models/folk/dog-2-${e}-${t}.glb`);load(`/models/folk/${e}-${t}.glb`);load(`/models/folk/${e}-near.glb`)";
  assert.equal(asks(code, "models/folk/paintball-1-gear.json"), true);
  assert.equal(asks(code, "models/folk/dog-2-husky-far.glb"), true);
  assert.equal(asks(code, "models/folk/dog-husky-far.glb"), false);
  assert.equal(shapesIn(code).length, 2);
});
test("every size of a building that the list names has to be there, whatever number its file carries", () => {
  const rows = [
    { file: "kit/parts41-old", levels: ["close", "near"] },
    { file: "kit/parts42-new", levels: ["close", "near", "far"], flock: 1 },
  ] as unknown as Listed[];
  assert.deepEqual(
    absent(rows, (f) => f.includes("parts42")),
    ["kit/parts41-old-close.glb", "kit/parts41-old-near.glb"],
  );
  assert.deepEqual(
    absent(rows, () => true),
    [],
  );
});
test("the land asks for the edition its list names", () => {
  assert.deepEqual(
    [...piecesOf({ wide: [[-6, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3]], near: [[2, -4]] })],
    ["wide_-6_1-3.bin", "near_2_-4.bin"],
  );
});
test("the public credits drop what the page drops and name every photo", () => {
  const street = { credit: "Mapillary abc, CC BY-SA", file: "1.webp" },
    commons = { credit: "Someone, CC BY-SA 4.0, Wikimedia Commons A.jpg", file: "2.webp" };
  assert.deepEqual(open([street, commons]), [commons]);
  const text = creditsOf(
    "The city\nMap: OpenStreetMap\nStreet photos: Mapillary contributors\nPlanes: adsb.lol (ODbL)\n",
    [commons],
    [commons],
  );
  assert.ok(text.includes("Map: OpenStreetMap") && text.includes(commons.credit) && text.includes("Tabler Icons"));
  assert.ok(!text.includes("Mapillary") && text.includes("adsb"));
  const used = new Set(Object.values(icons).map((icon) => icon.set));
  const repo = readFileSync(new URL("../CREDITS.md", import.meta.url), "utf8");
  for (const [set, title, copyright] of [
    ["framework7", "Framework7 Icons 5.0.5", "Copyright (c) 2016 Vladimir Kharlampidi"],
    ["fluent", "Fluent System Icons", "Copyright (c) 2020 Microsoft Corporation"],
    ["tabler", "Tabler Icons", "Copyright (c) 2020-2026 Paweł Kuna"],
  ]) {
    assert.ok(used.has(set), set);
    assert.ok(text.includes(`${title}, ${copyright} (MIT)`), set);
    assert.ok(repo.includes(`${title} (MIT)`) && repo.includes(copyright), set);
  }
  assert.ok(text.includes("copies or substantial portions of the Software"));
});
test("names, addresses and keys are found, and words that only contain a name are not", () => {
  const who = { words: ["ada"], loose: ["ada@example.com"] };
  for (const text of ["for Ada", "/Users/x/y", "door.tail1234.ts.net", "100.101.2.3", "ADA@example.com"])
    assert.notDeepEqual(leaks(text, who), [], text);
  for (const text of ["Canada", "adapt", "/home/web_user", "100.5.2.3"]) assert.deepEqual(leaks(text, who), [], text);
  assert.deepEqual(leaks("mail me@example.org", who, true), ["me@example.org"]);
});
test("every page stands alone in its process but the hop, and only hashed files are kept for a year", () => {
  const rules = rulesOf(readFileSync(new URL("_headers", import.meta.url), "utf8")),
    of = (path: string) => headersFor(rules, path);
  assert.equal(of("/").get("Cross-Origin-Embedder-Policy"), "require-corp");
  for (const path of ["/hop", "/hop.html"])
    assert.equal(
      of(path).has("Cross-Origin-Opener-Policy") || of(path).has("Cross-Origin-Embedder-Policy"),
      false,
      path,
    );
  assert.match(of("/assets/main-abc.js").get("Cache-Control") ?? "", /immutable/);
  for (const path of [
    "/",
    "/data/kinds.json",
    "/data/buses/days.json",
    "/credits.txt",
    "/models/index.json",
    "/models/kit/parts-20.json",
  ])
    assert.equal(of(path).has("Cache-Control"), false, path);
  for (const path of ["/tile/1/2.json", "/models/far/near_1_2.bin", "/models/a-close.glb", "/sounds/a.m4a"])
    assert.match(of(path).get("Cache-Control") ?? "", /^public, max-age=\d+$/, path);
});
test("the public code follows every way in which a file names another, and holds nothing of the door", () => {
  const root = fileURLToPath(new URL("..", import.meta.url)),
    all = closure(root, ["src/arrive.ts"]);
  for (const f of [
    "src/main.ts",
    "src/base/drawing/shader-nodes/garden-shader.ts",
    "src/place/buildings/old-town/shopfront.ts",
    "src/place/buildings/old-town/shop-trades.ts",
    "src/place/buildings/old-town/shops.json",
    "src/play/games/paintball/index.ts",
    "src/interface/hud/finder.worker.ts",
    "src/interface/app/update-prompt.ts",
  ])
    assert.ok(all.has(f), f);
  assert.deepEqual(
    [...all].filter(
      (f) => f.includes("(missing)") || /shell\/(?:door|put|mcp)\.ts$|server\/(?:serve|buses|planes)\.ts$/.test(f),
    ),
    [],
  );
});
test("the pictures of a face, of hair and of clothes go with the edition that the page names", () => {
  for (const part of ["-face.webp", "-hair.webp", "-body.webp", ".glb"])
    assert.ok(callsOf(`folk/you-2-Male_Adult_08${part}`).includes("you-2"), part);
});
test("his arms go out for every way to hold something, whoever he is", () => {
  const known = new Set(
    namesIn(readFileSync(new URL("../src/play/games/zombies/npc-gunner.ts", import.meta.url), "utf8")),
  );
  for (const holds of Object.keys(HOLDS))
    for (const name of [`arms-5-${holds}.glb`, `arms-6-${holds}-Female_Adult_01.glb`])
      assert.ok(
        callsOf(name).some((n) => known.has(n)),
        name,
      );
});

test("a package goes out only with a licence from the list and the text of it", () => {
  const good = { name: "a", version: "1.0.0", licence: "MIT", text: "MIT License" };
  assert.deepEqual(wrongIn([good]), []);
  assert.match(wrongIn([{ ...good, licence: "GPL-2.0-only" }])[0], /not on the list/);
  assert.match(wrongIn([{ ...good, licence: "" }])[0], /no licence is not on the list/);
  assert.match(wrongIn([{ ...good, text: "" }])[0], /no licence text/);
  assert.match(pageOf([good]), /a 1\.0\.0 \(MIT\)\n\nMIT License/);
});
test("a bundled file belongs to the innermost package it lies in", () => {
  assert.equal(
    folderOf("/x/node_modules/.pnpm/a@1/node_modules/@s/a/dist/i.js"),
    "/x/node_modules/.pnpm/a@1/node_modules/@s/a",
  );
  assert.equal(folderOf("/x/src/main.ts"), null);
});
