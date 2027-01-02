import assert from "node:assert/strict";
import { test } from "node:test";
import { bare, listed, piecesOf, pour } from "./radio-stream.ts";

const list = (from: number, n: number): string =>
  `#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:${from}\n${Array.from({ length: n }, (_, k) => `#EXTINF:9.984,\na/media_${from + k}.aac`).join("\n")}\n`;
const AT = "https://air.example/one/list.m3u8";
test("pieces have the number and the whole address that the list gives them", () => {
  assert.deepEqual(piecesOf(list(7, 2), AT), [
    { n: 7, url: "https://air.example/one/a/media_7.aac" },
    { n: 8, url: "https://air.example/one/a/media_8.aac" },
  ]);
  assert.equal(listed(AT), true);
  assert.equal(listed("/live/ckcu"), false);
});
test("the note at the head of a piece goes, its sound stays", () => {
  assert.deepEqual([...bare(new Uint8Array([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 3, 9, 9, 9, 255, 241]))], [255, 241]);
  assert.deepEqual([...bare(new Uint8Array([255, 241]))], [255, 241]);
});
test("a list is heard as one stream: no piece twice, none left out, and it waits for the next one", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let lists = 0;
  const heard: number[] = [],
    off = new AbortController();
  t.mock.method(globalThis, "fetch", async (url: string) =>
    url === AT
      ? new Response(list([10, 10, 11][Math.min(lists++, 2)], 3))
      : new Response(new Uint8Array([Number(/media_(\d+)/.exec(url)?.[1])])),
  );
  const { type, body } = await pour(AT, off.signal),
    reader = body.getReader();
  assert.equal(type, "audio/aac");
  const reads = (async () => {
    for (let k = 0; k < 3; k += 1) heard.push((await reader.read()).value?.[0] ?? -1);
  })();
  for (let k = 0; k < 40; k += 1) {
    await new Promise((go) => {
      setImmediate(go);
    });
    if (heard.length === 2) t.mock.timers.tick(3000);
  }
  await reads;
  assert.deepEqual(heard, [11, 12, 13]);
  off.abort();
});
