import assert from "node:assert/strict";
import { test } from "node:test";
import { empty } from "./dispose-scene.ts";

test("everything a page holds is let go, however deep and however often it is held", () => {
  const wall = new Float32Array(100),
    index = new Uint16Array(wall.buffer, 0, 8),
    sky = new Uint8Array(50),
    leaf = new Float32Array(10);
  const block: Record<string, unknown> = {
    mesh: { geometry: { position: { array: wall }, index: { array: index } } },
    list: [{ sky }],
  };
  block.itself = block;
  assert.equal(empty([new Map([["0,0", block]]), { trees: new Set([leaf]) }]), 400 + 50 + 40);
  for (const a of [wall, index, sky, leaf]) assert.equal(a.buffer.byteLength, 0);
});
test("a value that is worked out on asking is not asked for", () => {
  assert.equal(
    empty([
      {
        get edges(): Float32Array {
          throw new Error("asked");
        },
      },
    ]),
    0,
  );
});
test("a picture is given back to the chip, also one that only the renderer knows", () => {
  const gone: string[] = [],
    picture = (name: string) => ({
      dispose: () => {
        gone.push(name);
      },
    });
  let known: object | null = { uniforms: { air: { value: picture("air") } } };
  const skin = {
      isMaterial: true,
      map: picture("map"),
      dispose: () => {
        known = null;
      },
    },
    group = {
      cards: picture("cards") as object | null,
      dispose: () => {
        group.cards = null;
      },
    };
  empty([[skin, group]], (o) => (o === skin ? known : null));
  assert.deepEqual(gone.sort(), ["air", "cards", "map"]);
});
