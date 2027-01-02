import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { creditsOf } from "../../../open/credits.ts";
import groups from "./credits.json" with { type: "json" };
import { known, licenceOf, partsIn, piecesOf, reads, shorter, up, workOf } from "./credits.ts";

const home = readFileSync(new URL("../../../public/credits.txt", import.meta.url), "utf8"),
  open = creditsOf(home, [{ credit: "A, CC0, B.jpg", file: "1.webp" }], [{ credit: "C, CC0, D.jpg" }]);
test("every part of the file stands in one group, at home and on the public page", () => {
  const all = groups.flatMap((g) => g.parts);
  assert.equal(new Set(all).size, all.length);
  for (const part of home.trim().split(/\n\n+/))
    assert.ok(known.has(part.split("\n")[0]), `add this to credits.json: ${part.slice(0, 80)}`);
  const has = new Set(partsIn(open).map((p) => p.title));
  for (const t of all) assert.ok(has.has(t) || t === "Keyboard suggestions", t);
  assert.ok(!has.has("Keyboard suggestions"));
});
test("no line is lost, the licence of the icons least of all", () => {
  const text = partsIn(open);
  assert.deepEqual(text.flatMap((p) => [p.title, ...p.lines]).sort(), open.split("\n").filter(Boolean).sort());
  assert.ok(
    text
      .find((p) => p.title === "MIT License (icons)")
      ?.lines.at(-1)
      ?.startsWith("SOFTWARE"),
  );
});
test("a work is taken apart, and any other line stays whole", () => {
  assert.deepEqual(workOf("Sundae: Flickr user: i.rene, https://a.org/File:Sundae_(1).jpg (CC BY 2.0)"), {
    title: "Sundae",
    author: "Flickr user: i.rene",
    from: "https://a.org/File:Sundae_(1).jpg",
    licence: "CC BY 2.0",
  });
  assert.equal(workOf("Changed: cut. Licences: https://a.org/by/2.0/, https://a.org/by/4.0/"), null);
});
test("a photo of Wikimedia Commons is a work too, and its name leads there", () => {
  assert.deepEqual(workOf("Jeangagnon, CC BY-SA 4.0, Wikimedia Commons 171 Slater St, Ottawa.jpg"), {
    title: "171 Slater St, Ottawa",
    author: "Jeangagnon",
    from: "https://commons.wikimedia.org/wiki/File:171_Slater_St%2C_Ottawa.jpg",
    licence: "CC BY-SA 4.0",
  });
});
test("licences are told from words and links, and no word is lost", () => {
  assert.deepEqual(
    piecesOf("Dogs: Quaternius, https://quaternius.com/a.html (CC0)").map((p) => [p.kind, p.text]),
    [
      ["text", "Dogs: Quaternius, "],
      ["link", "quaternius.com"],
      ["text", " "],
      ["licence", "CC0"],
    ],
  );
  assert.deepEqual(
    piecesOf(
      "Licences: https://creativecommons.org/licenses/by-sa/4.0/, https://creativecommons.org/publicdomain/zero/1.0/",
    ).map((p) => p.text),
    ["Licences: ", "CC BY-SA 4.0", " ", "CC0 1.0"],
  );
  assert.deepEqual(
    piecesOf("A (CC BY-SA 4.0), B (public domain)").map((p) => p.href),
    [undefined, "https://creativecommons.org/licenses/by-sa/4.0/", undefined, undefined],
  );
  for (const l of open.split("\n")) {
    const said = piecesOf(l)
      .filter((p) => p.kind === "text")
      .map((p) => p.text.trim())
      .filter((w) => w.length > 2);
    for (const w of said) assert.ok(l.includes(w), l);
  }
});
test("every work in the lists has a licence of its own, so the list of licences can go", () => {
  assert.equal(
    shorter("Changed: cut and made smaller. Licences: https://creativecommons.org/licenses/by/2.0/"),
    "Changed: cut and made smaller.",
  );
  for (const { title, lines } of partsIn(open))
    for (const l of lines) {
      const w = workOf(l);
      if (w?.licence.startsWith("CC")) assert.ok(licenceOf(w.licence).href, `${title}: ${w.licence}`);
    }
});
test("back goes one step, and only text scrolls", () => {
  assert.deepEqual(["credits food", "credits", "privacy", "about", "import", "data"].map(up), [
    "credits",
    "about",
    "about",
    "",
    "data",
    "",
  ]);
  assert.deepEqual(["credits food", "credits", "privacy", "about", "data"].map(reads), [
    true,
    false,
    true,
    false,
    false,
  ]);
});
