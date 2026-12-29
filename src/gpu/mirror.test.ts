import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { float } from "three/tsl";
import { BODY_SPECS, createLoftedCarMaterial } from "../../vendor/slop-newyork/cars.js";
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

test("the car's geometric occlusion reaches both kinds of indirect reflection", () => {
  const surface = createLoftedCarMaterial(BODY_SPECS.suv);
  assert.ok(surface.aoNode?.isNode);
  const model = new THREE.MeshPhysicalNodeMaterial({ clearcoat: 1 }).setupLightingModel(),
    ao = float(0.45),
    factors = new Map<string, Node>(),
    takes = (name: string) => ({ mulAssign: (factor: Node) => factors.set(name, factor) });
  Object.assign(model, {
    indirectDiffuse: () => {},
    indirectSpecular: () => {},
    clearcoatSpecularIndirect: takes("coat"),
  });
  model.indirect({
    context: {
      ambientOcclusion: ao,
      reflectedLight: { indirectDiffuse: takes("diffuse"), indirectSpecular: takes("paint") },
    },
  } as never);
  assert.equal(factors.get("coat"), ao);
  assert.equal(factors.get("diffuse"), ao);
  const paint = new Set<Node>();
  factors.get("paint")?.traverse((n) => paint.add(n));
  assert.ok(paint.has(ao));
});
