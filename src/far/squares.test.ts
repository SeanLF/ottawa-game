import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { test } from "node:test";
import { SIDE, type Square, squares, standing } from "./squares.ts";

const EDGE = SIDE / 2;
/** One house of 12 by 8 m, turned by 45 degrees, walls 6 m and roof 3 m high, in the square (0, 0). */
const house = (x: number, y: number): Square => ({ a: 0, b: 0, x: -EDGE, y: -EDGE, major: 0, streets: 0, lines: new Uint16Array(), land: new Uint16Array(), tones: new Uint8Array(), hard: new Uint16Array(), trees: new Uint16Array(), crowns: new Uint8Array(), high: new Float32Array(), over: [1, 1, 0, 0], top: 9, seeds: new Float32Array([1]), bodies: new Uint16Array([(x + EDGE) * 8, (y + EDGE) * 8, 1200, 800, 0, 300, 300, 32768 + 150]), skins: new Uint8Array([64, 1, 0, 0]) });

test("a simple house stops him inside its walls and nowhere else, also turned and across the edge of a plot", () => {
  const s = house(640, 1000), roof = standing((x, y) => (x >= 0 && y >= 0 && x < SIDE && y < SIDE ? s : undefined)), c = Math.SQRT1_2;
  assert.equal(roof(640, 1000), 9);
  for (const along of [-5.8, 5.8]) assert.equal(roof(640 + along * c, 1000 + along * c), 9, "along its length");
  for (const across of [-4.3, 4.3]) assert.equal(roof(640 - across * c, 1000 + across * c), 0, "past its short side");
  assert.equal(roof(646.5 * 1, 1000), 0);
  assert.equal(roof(-50, 1000), 0, "no square there");
});

test("the squares around him come nearest first, a broken one is not asked for again, and those behind him are given back", async () => {
  const asked: string[] = [], came: string[] = [], went: string[] = [], real = globalThis.fetch, warn = console.warn;
  const index = [-1, 0, 1, 2, 3, 9].map((a) => [a, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 9]);
  globalThis.fetch = (async (url: string) => {
    asked.push(url);
    if (url.endsWith(".json")) return new Response(JSON.stringify(index));
    return url.includes("_2_0") ? new Response("no", { status: 404 }) : new Response(gzipSync(new Uint8Array(4 + 16 + 256 * 256 * 2 + 4)));
  }) as typeof fetch;
  console.warn = () => {};
  try {
    const around = squares(5000, (s) => { came.push(`${s.a}`); }, (s) => { went.push(`${s.a}`); }), walk = async (x: number, done: () => boolean) => { for (let k = 0; k < 900 && !done(); k += 1) { around.step(x, 2000); await new Promise((go) => { setTimeout(go, 4); }); } around.step(x, 2000); };
    await around.known;
    assert.ok(!around.there(4000, 2000));
    await walk(4000, () => came.length > 2 && asked.length > 4);
    assert.equal(asked[1], "/models/far/square_0_0.bin");
    assert.deepEqual([...came].sort(), ["-1", "0", "1"]);
    assert.ok(around.there(4000, 2000) && around.at(4000, 2000)?.a === 0);
    assert.equal(asked.filter((u) => u.includes("_2_0")).length, 1);
    await walk(14000, () => went.length > 1);
    assert.deepEqual(went.sort(), ["-1", "0"]);
    assert.ok(!came.includes("9"));
  } finally { globalThis.fetch = real; console.warn = warn; }
});
