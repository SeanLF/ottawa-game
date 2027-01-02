import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import type { Tile } from "../base/contracts/answers.ts";
import { offSegment } from "../base/core/solid-volume.ts";
import { LOW, PLACES, STEP } from "../life/events/crowd-days/look.ts";
import type { Deck } from "../place/ground/bridges/bridge-decks.ts";
import { floorsOf } from "../place/ground/bridges/deck-floor.ts";
import type { Block } from "../place/ground/city-blocks/block.ts";
import { layGrid } from "../place/ground/city-blocks/paving-areas.ts";
import { rows } from "../place/ground/terraces/terrace-heights.ts";
import { cityData, here, page } from "../play/player/replay-page.ts";

const HOME = process.env.CITY ?? "http://127.0.0.1:8318",
  FOLDER = process.env.FEASTS
    ? pathToFileURL(`${process.env.FEASTS}/`)
    : new URL("../../builder/page/models/feasts/", import.meta.url),
  FILE = new URL(`${PLACES}.bin`, FOLDER),
  CELL = 128,
  STRIDE = 8,
  OFF = 0.3,
  ROOM = 0.5;
const peopleIn = (file: URL): { x: number; y: number; z: number }[] => {
  const table = readFileSync(file),
    start = 4 + table.readUInt32LE(0),
    { from } = JSON.parse(table.toString("utf8", 4, start));
  return Array.from({ length: (table.length - start) / STRIDE }, (_, k) => {
    const [x, y, z] = [0, 2, 4].map((at) => table.readUInt16LE(start + k * STRIDE + at));
    return { x: from[0] + x * STEP, y: from[1] + y * STEP, z: LOW + z / 100 };
  });
};
const people = here && existsSync(FILE) ? peopleIn(FILE) : [],
  cellOf = (v: number) => Math.floor(v / CELL),
  keys = [...new Set(people.map(({ x, y }) => `${cellOf(x)},${cellOf(y)}`))],
  tiles = await Promise.all(
    keys.map((key) =>
      fetch(`${HOME}/tile/${key.replace(",", "/")}`, { headers: { connection: "close" } }).then(
        (r) => r.json() as Promise<Tile>,
        () => null,
      ),
    ),
  ),
  skip = people.length > 0 && tiles.every(Boolean) ? false : `needs the city data and ${PLACES}`;
test("everybody in the crowd of the first of July stands on the ground of the game", { skip }, async () => {
  page(20260701);
  const { provingGround } = await import("../play/player/replay-land.ts"),
    { blocks, land } = provingGround(),
    decks = floorsOf(cityData<{ decks: Deck[] }>("bridges").decks.filter((d) => d.dry !== 1));
  tiles.forEach((tile, k) => {
    const [i, j] = keys[k].split(",").map(Number);
    if (!tile) return;
    const raw = new Float32Array(new Uint8Array(Buffer.from(tile.ground, "base64")).buffer),
      ground = layGrid(raw, tile.n, i * CELL, j * CELL, "today");
    blocks.set(keys[k], { i, j, n: tile.n, ground, levels: null, older: null } as Block);
  });
  const wrong = people.filter(({ x, y, z }) => {
    const ground = decks(x, y) ?? land.height(x, y);
    return ground === null || Math.abs(ground - z) > OFF;
  });
  assert.deepEqual([wrong.length, wrong.slice(0, 5)], [0, []]);
});
test("nobody in the crowd of the first of July stands in the wall of a terrace", { skip }, () => {
  const walls = rows.flatMap(({ line, cheeks }) => {
    const heads = cheeks.map(([p]) => p.slice(0, 2).join());
    return [line, ...cheeks]
      .flatMap((run) => run.slice(1).map((b, k) => [run[k], b]))
      .filter((run) => !run.every((p) => heads.includes(p.slice(0, 2).join())))
      .map(([a, b]) => [a[0], a[1], b[0], b[1]]);
  });
  const inside = people.filter(({ x, y }) => walls.some((w) => offSegment(w, x, y) < ROOM));
  assert.deepEqual([inside.length, inside.slice(0, 5)], [0, []]);
});
