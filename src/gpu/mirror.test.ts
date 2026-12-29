import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three/webgpu";
import { Mirror, mirror } from "./mirror.ts";

const lit = (coated: boolean): string[] => {
  const got: string[] = [],
    takes = (name: string) => ({ addAssign: () => got.push(name) });
  mirror.map = new THREE.Texture();
  new Mirror().setup({
    context: { radiance: takes("paint"), lightingModel: { clearcoatRadiance: coated ? takes("coat") : null } },
  } as never);
  mirror.map = null;
  return got;
};

test("the sky is mirrored in the clear coat too, not only in the paint under it", () => {
  assert.deepEqual(lit(true), ["paint", "coat"]);
  assert.deepEqual(lit(false), ["paint"]);
});
