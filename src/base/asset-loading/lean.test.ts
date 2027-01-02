import assert from "node:assert/strict";
import { test } from "node:test";
import { leanOf } from "./lean.ts";
import { HOME } from "./packed-folders.ts";

test("a handheld asks for the copy without the largest picture", () =>
  assert.equal(leanOf(`/models/${HOME}/stone-color.ktx2`), `/models/lean/${HOME}/stone-color.ktx2`));
test("a picture without such a copy keeps its address", () =>
  assert.equal(leanOf("/models/folk/nobody.ktx2"), "/models/folk/nobody.ktx2"));
