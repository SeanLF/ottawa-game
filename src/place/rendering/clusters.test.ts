import assert from "node:assert/strict";
import { test } from "node:test";
import { createMeshlets, ready } from "three/addons/utils/MeshletGeometryUtils.js";
import * as THREE from "three/webgpu";
import { clustered, revived, shapeOf } from "./clusters.ts";

const FUNCTIONS = new Set(["position", "normal", "uv", "hasAttribute", "attribute", "chunkBounds", "chunkCone"]),
  NODES = new Set(["indexBuffer", "lodOffsets"]);

test("meshlets made in the worker and posted are the ones that three makes itself", async () => {
  await ready;
  const geometry = new THREE.SphereGeometry(3, 40, 30),
    shape = shapeOf(geometry);
  assert.ok(shape);
  const posted = revived(structuredClone(clustered(structuredClone(shape))), geometry),
    own = createMeshlets(geometry),
    plain = (made: object) =>
      JSON.parse(
        JSON.stringify(
          Object.fromEntries(
            Object.entries(made)
              .filter(([name]) => !FUNCTIONS.has(name) && !NODES.has(name) && name !== "geometry")
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([name, value]) => [name, value instanceof Map ? [...value] : value]),
          ),
        ),
      );
  assert.deepEqual(plain(posted), plain(own));
  assert.equal(posted.geometry, geometry);
  assert.ok(posted.lodOffsetValues.length && posted.lodOffsetValues.every((one) => one instanceof THREE.Vector4));
});

test("a shape whose lists were let go after they reached the graphics card is not sent", () => {
  const geometry = new THREE.BoxGeometry();
  assert.ok(shapeOf(geometry));
  Object.assign(geometry.attributes.position, { array: new Float32Array() });
  assert.equal(shapeOf(geometry), null);
  const bare = new THREE.BoxGeometry().deleteAttribute("normal");
  assert.equal(shapeOf(bare), null);
});
