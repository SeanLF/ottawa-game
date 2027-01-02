import assert from "node:assert/strict";
import { test } from "node:test";
import { PUBLIC, plain, way } from "./public-paths.ts";

test("every answer of the data server has a file of its own, with an ending", () => {
  assert.deepEqual(["/tile/-3/24", "/air/0/-7", "/kinds"].map(plain), [
    "/tile/-3/24.json",
    "/air/0/-7.jpg",
    "/data/kinds.json",
  ]);
});
test("files keep their address", () => {
  for (const path of ["/models/index.json", "/face/1_0.webp", "/sounds/a.mp3", "/"]) assert.equal(plain(path), path);
});
test("without PUBLIC=1 nothing changes", () => {
  assert.equal(PUBLIC, false);
  assert.equal(way("/tile/1/2"), "/tile/1/2");
});
