import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { AttributeType } from "three/src/renderers/common/Constants.js";
import Info from "three/src/renderers/common/Info.js";
import { oneCopy } from "../../base/drawing/free-after-upload.ts";
import { type Counter, tellsUploads } from "./uploaded.ts";

interface Sender {
  update: (attribute: THREE.BufferAttribute, type: number) => void;
}
const from: string = "three/src/renderers/common/Attributes.js",
  { default: Attributes } = (await import(from)) as { default: new (backend: object, info: Info) => Sender };

test("a shape gives its numbers back after three.js has sent and counted them", () => {
  const sent: number[] = [],
    send = (a: THREE.BufferAttribute) => sent.push(a.array.length),
    info = new Info(),
    attributes = new Attributes({ createAttribute: send, createIndexAttribute: send }, info),
    g = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3))
      .setAttribute("tone", new THREE.BufferAttribute(new Uint16Array(16), 4, true))
      .setIndex([0, 1, 2]);
  oneCopy(g);
  tellsUploads(info as unknown as Counter);
  attributes.update(g.attributes.position as THREE.BufferAttribute, AttributeType.VERTEX);
  attributes.update(g.attributes.tone as THREE.BufferAttribute, AttributeType.VERTEX);
  attributes.update(g.index!, AttributeType.INDEX);
  assert.deepEqual(sent, [9, 16, 3]);
  assert.deepEqual([info.memory.attributesSize, info.memory.indexAttributesSize], [68, 6]);
  assert.deepEqual(
    [g.attributes.position, g.attributes.tone, g.index!].map((a) => (a as THREE.BufferAttribute).array.length),
    [0, 0, 0],
  );
});
