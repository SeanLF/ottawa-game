import assert from "node:assert/strict";
import { test } from "node:test";
import { uv } from "three/tsl";
import { ofObject } from "./own.ts";

test("two pictures of one thing start apart, because three.js merges pictures that start as the same one", () => {
  const first = (name: string) => (ofObject.picture(name, uv()) as unknown as { value: { uuid: string } }).value.uuid;
  assert.notEqual(first("mask"), first("drive"));
  assert.notEqual(first("mask"), first("air"));
});
