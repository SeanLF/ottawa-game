import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { glyphs, logos } from "../../base/controls/gamepad-types.ts";
import { buttonOf, isDrawn, pictureOf } from "./icon-svg.ts";
import icons from "./icons.json" with { type: "json" };

const SYMBOLS = new URL("./symbols/", import.meta.url),
  here = existsSync(SYMBOLS),
  names = here
    ? readdirSync(SYMBOLS)
        .filter((f) => f.endsWith(".webp"))
        .map((f) => f.slice(0, -5))
    : [];
test("every symbol of the page has a free twin, and every twin a symbol", {
  skip: here ? false : "the symbols are not in the public code",
}, () => {
  assert.deepEqual(
    names.filter((n) => !isDrawn(n)),
    [],
  );
  assert.deepEqual(
    Object.entries(icons)
      .filter(([n, { set }]) => set !== "simple" && !names.includes(n))
      .map(([n]) => n),
    [],
  );
});
test("every button of every controller is drawn", () => {
  for (const [symbol] of Object.values(glyphs).flatMap((g) => Object.values(g)))
    assert.ok(symbol === "hand.tap" || buttonOf(symbol), symbol);
  for (const symbol of Object.values(logos)) assert.ok(isDrawn(symbol), symbol);
});
test("every stored drawing names its licensed source and its coordinate box", () => {
  for (const [name, icon] of Object.entries(icons)) {
    assert.ok(["framework7", "fluent", "tabler", "simple"].includes(icon.set), name);
    assert.ok(icon.icon.length > 0, name);
    const box = icon.viewBox.split(" ").map(Number);
    assert.equal(box.length, 4, name);
    assert.ok(box.every(Number.isFinite) && box[2] > 0 && box[3] > 0, name);
    assert.match(icon.body, /<(?:path|g|mask)\b/, name);
  }
});
test("a picture is one closed drawing, and an unknown name draws nothing", () => {
  const svg = decodeURIComponent(pictureOf("l2.button.roundedtop.horizontal.fill"));
  assert.match(svg, /^data:image\/svg\+xml,<svg [^>]*>.*<path .*<\/svg>$/);
  assert.equal(isDrawn("no.such.symbol"), false);
});
