import assert from "node:assert/strict";
import { test } from "node:test";
import { ivec2, texture } from "three/tsl";
import { DataTexture } from "three/webgpu";
import { bonesIn } from "../../base/drawing/shader-nodes/bone-texture-skinning.ts";

test("a body reads the longer table once a new move is taught, not the one it was made with", () => {
  const short = new DataTexture(new Uint8Array(4), 1, 1),
    long = new DataTexture(new Uint8Array(8), 1, 2),
    table = texture(short),
    read = bonesIn(table)(ivec2(0, 0)) as unknown as { value: DataTexture };
  assert.equal(read.value, short);
  table.value = long;
  assert.equal(read.value, long);
});
