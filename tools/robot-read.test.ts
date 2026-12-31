import assert from "node:assert/strict";
import { test } from "node:test";
import { blackIn, consoleError, isPictureEmpty, samePixels, shareOfOneColour, tabsWrong } from "./robot-read.ts";

const rgb = (pixels: readonly (readonly [number, number, number])[]): Uint8Array => Uint8Array.from(pixels.flat());
const solid = (length: number, colour: readonly [number, number, number]): Uint8Array =>
  Uint8Array.from(Array.from({ length }, () => colour).flat());

test("a picture of one colour is empty while a mixed picture is not", () => {
  const blue = solid(64 * 36, [0, 0, 255]),
    mixed = Uint8Array.from({ length: 64 * 36 * 3 }, (_, i) => (i * 37) % 256);
  assert.equal(shareOfOneColour(blue, 3), 1);
  assert.equal(isPictureEmpty(blue, 3, 0.5), true);
  assert.ok(shareOfOneColour(mixed, 3) < 0.5);
  assert.equal(isPictureEmpty(mixed, 3, 0.5), false);
  assert.equal(
    isPictureEmpty(
      rgb([
        [10, 20, 30],
        [10, 20, 30],
        [10, 20, 30],
      ]),
      3,
      0.9,
    ),
    true,
  );
});

test("two pictures are the same only when every pixel matches", () => {
  const a = Uint8Array.from([1, 2, 3, 4, 5, 6]),
    b = Uint8Array.from([1, 2, 3, 4, 5, 6]),
    c = Uint8Array.from([1, 2, 3, 4, 5, 7]);
  assert.equal(samePixels(a, b), true);
  assert.equal(samePixels(a, c), false);
  assert.equal(samePixels(a, Uint8Array.from([1, 2, 3])), false);
});

test("console errors are kept except the known missing news and stock fallback", () => {
  const line = (type: string, text: string, url?: string) => ({ type, text, ...(url ? { url } : {}) });
  assert.equal(consoleError(line("info", "hello")), null);
  assert.equal(consoleError(line("warning", "careful")), null);
  assert.equal(consoleError(line("log", "error text")), null);
  assert.equal(consoleError(line("error", "boom")), "boom");
  assert.equal(consoleError(line("pageerror", "thrown")), "thrown");
  const news = "Failed to load resource: the server responded with a status of 404 (Not Found)",
    news500 = "Failed to load resource: the server responded with a status of 500 (Internal Server Error)",
    stock = "Failed to load resource: the server responded with a status of 404 (Not Found)";
  assert.equal(consoleError(line("error", news, "http://127.0.0.1:8671/city/news")), null);
  assert.equal(consoleError(line("error", news500, "http://localhost:8671/city/news")), null);
  assert.equal(consoleError(line("error", stock, "http://127.0.0.1:8671/models/kit/furniture-11.json")), null);
  assert.equal(
    consoleError(
      line(
        "error",
        "Failed to load resource: the server responded with a status of 404 (Not Found)",
        "http://127.0.0.1:8671/assets/missing.js",
      ),
    ),
    news,
  );
});

test("menu tabs must match the expected names in order", () => {
  const tabs = ["Game", "Character", "World"];
  assert.equal(tabsWrong(tabs, ["Game", "Character", "World"]), "");
  assert.match(tabsWrong(tabs, ["Game", "Character"]), /World/);
  assert.match(tabsWrong(tabs, ["Game", "Character", "World", "Music"]), /Music/);
  assert.match(tabsWrong(tabs, ["Game", "World", "Character"]), /expected Game, Character, World/);
  assert.match(tabsWrong(tabs, []), /none/);
});

test("one black picture is told, and so is a canvas that was never drawn", () => {
  assert.equal(blackIn([{ brightest: 90 }, { brightest: 12 }], 12), "");
  assert.equal(blackIn([{ brightest: 90 }, { brightest: 11 }], 12), "1 of 2 pictures are black");
  assert.equal(blackIn([], 12), "no picture was drawn");
});
