import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { pages } from "../../interface/command-wheel/slots.ts";
import { LISTED, LISTING } from "./city.ts";

test("every city in the list has a photo and a sign", () => {
  const has = (path: string): boolean => existsSync(new URL(`../../interface/hud/${path}.webp`, import.meta.url));
  assert.deepEqual(
    LISTING.flatMap(({ id, symbol }) => [`scenes/${id}`, `symbols/${symbol}`]).filter((path) => !has(path)),
    [],
  );
});
test("the wheel offers the cities of the list, in the same order", () => {
  const offered = pages.flatMap(({ slots }) => slots.flatMap(({ set }) => (set?.style ? [set.style] : [])));
  assert.deepEqual(offered, LISTED);
});
