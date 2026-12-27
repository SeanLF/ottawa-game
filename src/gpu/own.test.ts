import assert from "node:assert/strict";
import { test } from "node:test";
import { uv } from "three/tsl";
import { ofObject } from "./own.ts";

test("pictures with two names start apart and one name stays one picture, because three.js merges by the first value", () => {
  const first = (name: string) => (ofObject.picture(name, uv()) as unknown as { value: { uuid: string } }).value.uuid;
  assert.notEqual(first("mask"), first("drive"));
  assert.notEqual(first("mask"), first("air"));
  assert.equal(first("mask"), first("mask"));
});
