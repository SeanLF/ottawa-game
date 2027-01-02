import assert from "node:assert/strict";
import { test } from "node:test";
import { positionWorld, vec2 } from "three/tsl";
import type { Node } from "three/webgpu";
import { CITIES } from "../../base/city-styles/city.ts";
import { LAYERS } from "../../base/city-styles/layer-variants.ts";
import { dreamAt } from "../../base/drawing/shader-nodes/dream-height-shader.ts";
import { oldHere, shownHere } from "./era-blend.ts";

const uniforms = (root: Node): Set<Node> => {
  const out = new Set<Node>();
  root.traverse((node) => {
    if ((node as Node & { isUniformNode?: boolean }).isUniformNode) out.add(node);
  });
  return out;
};

test("a layer that both cities draw is always true, and lanes depends on both none rows", () => {
  for (const layer of LAYERS) {
    const both = CITIES.old.sets[layer] !== "none" && CITIES.solarpunk.sets[layer] !== "none",
      node = shownHere(layer);
    if (both) {
      assert.equal((node as unknown as { value?: unknown }).value, true, layer);
      assert.equal(uniforms(node).size, 0, layer);
    }
  }
  const lanes = uniforms(shownHere("lanes")),
    oldPart = uniforms(oldHere().lessThan(0.5)),
    dreamPart = uniforms(
      dreamAt(vec2(positionWorld.x, positionWorld.z.negate()) as unknown as Node<"vec2">).lessThan(0.5),
    );
  assert.ok([...oldPart].some((node) => lanes.has(node)));
  assert.ok([...dreamPart].some((node) => lanes.has(node)));
});
