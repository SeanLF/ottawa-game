import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { test } from "node:test";
import { larger, MARGIN, type Piece, pieces, sizeOf, standing, TABLE, WORDS } from "./pieces.ts";

/** Houses as the builder writes them: x, y, length, width, wall height, all in metres, turned by 45 degrees, with a roof 3 m high. */
const table = (...houses: [x: number, y: number, long: number, wide: number, wall: number][]): Uint16Array => {
  const out = new Uint16Array(Math.ceil(houses.length / TABLE) * TABLE * WORDS);
  houses.forEach(([x, y, long, wide, wall], k) =>
    out.set(
      [
        (x + MARGIN) * 8,
        (y + MARGIN) * 8,
        long * 100,
        wide * 100,
        0,
        wall * 50,
        wall * 50,
        32768 + 150,
        64 + 256,
        0,
        0,
        0,
      ],
      k * WORDS,
    ),
  );
  return out;
};
const none = new Uint16Array(),
  piece = (list: Uint16Array, houses: number): Piece => ({
    kind: "near",
    a: 0,
    b: 0,
    side: 2048,
    x: -MARGIN,
    y: -MARGIN,
    streets: 0,
    houses,
    start: 0,
    top: 9,
    cells: none,
    lines: none,
    land: none,
    tones: new Uint8Array(),
    hard: none,
    table: list,
    trees: none,
    crowns: new Uint8Array(),
    high: new Float32Array(),
  });

test("a simple house stops him inside its walls and nowhere else, also turned and across the edge of a plot", () => {
  const p = piece(table([640, 1000, 12, 8, 6]), 1),
    roof = standing((x, y) => (x >= 0 && y >= 0 && x < 2048 && y < 2048 ? p : undefined)),
    c = Math.SQRT1_2;
  assert.equal(roof(640, 1000), 9);
  for (const along of [-5.8, 5.8]) assert.equal(roof(640 + along * c, 1000 + along * c), 9, "along its length");
  for (const across of [-4.3, 4.3]) assert.equal(roof(640 - across * c, 1000 + across * c), 0, "past its short side");
  assert.equal(roof(646.5, 1000), 0);
  assert.equal(roof(-50, 1000), 0, "no piece there");
});

test("empty rows at the end of a table are no houses", () => {
  const p = piece(table([640, 1000, 12, 8, 6]), 1);
  assert.equal(standing(() => p)(0, 0), 0);
});

test("of a cell only the houses larger than asked are named, and never one of the next cell", () => {
  const t = table([0, 0, 9, 9, 30], [0, 0, 40, 9, 6], [0, 0, 9, 9, 6], [0, 0, 9, 9, 3], [0, 0, 9, 9, 50]);
  assert.deepEqual(
    [0, 1, 2, 3].map((k) => Math.round(sizeOf(t, k))),
    [30, 14, 6, 3],
  );
  assert.deepEqual(
    [0, 3.5, 5, 14, 29, 31].map((than) => larger(t, 0, 4, than)),
    [4, 3, 3, 1, 1, 0],
  );
  assert.equal(larger(t, 4, 1, 40), 1);
});

test("the pieces around him come nearest first, a broken one is not asked for again, and those behind him are given back", async () => {
  const asked: string[] = [],
    came: number[] = [],
    went: number[] = [],
    real = globalThis.fetch,
    warn = console.warn;
  globalThis.fetch = (async (url: string) => {
    asked.push(url);
    return url.includes("_2_0")
      ? new Response("no", { status: 404 })
      : new Response(gzipSync(new Uint8Array(32 + 128 * 128 * 2)));
  }) as typeof fetch;
  console.warn = () => {};
  try {
    const around = pieces(
      "near",
      Promise.resolve([-1, 0, 1, 2, 3, 9].map((a) => [a, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])),
      2700,
      (p) => {
        came.push(p.a);
      },
      (p) => {
        went.push(p.a);
      },
    );
    const walk = async (x: number): Promise<void> => {
      for (let k = 0; k < 900 && around.step(x, 1000); k += 1)
        await new Promise((go) => {
          setTimeout(go, 4);
        });
    };
    await around.known;
    assert.ok(!around.there(1500, 1000));
    await walk(1500);
    assert.equal(asked[0], "/models/far/near_0_0.bin");
    assert.deepEqual(came, [0, 1, -1]);
    assert.ok(around.there(1500, 1000) && around.at(1500, 1000)?.a === 0);
    assert.equal(asked.filter((u) => u.includes("_2_0")).length, 1);
    await walk(6500);
    assert.deepEqual([...came].sort(), [-1, 0, 1, 3]);
    assert.deepEqual(went.sort(), [-1, 0]);
  } finally {
    globalThis.fetch = real;
    console.warn = warn;
  }
});

test("a piece that was made anew is asked for under its new name", async () => {
  const asked: string[] = [],
    real = globalThis.fetch;
  globalThis.fetch = (async (url: string) => {
    asked.push(url);
    return new Response(gzipSync(new Uint8Array(32 + 128 * 128 * 2)));
  }) as typeof fetch;
  try {
    const around = pieces(
      "near",
      Promise.resolve([
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2],
        [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      ]),
      2700,
      () => {},
      () => {},
    );
    await around.known;
    for (let k = 0; k < 400 && around.step(1000, 1000); k += 1)
      await new Promise((go) => {
        setTimeout(go, 4);
      });
    assert.deepEqual(asked, ["/models/far/near_0_0-2.bin", "/models/far/near_1_0.bin"]);
  } finally {
    globalThis.fetch = real;
  }
});
