import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { alike, type File, type Pictures } from "./texture-dedupe.ts";

const file = (
  bytes: number[],
  look: Partial<THREE.Texture> = {},
): { material: THREE.MeshStandardMaterial; map: THREE.Texture; gltf: File } => {
  const map = Object.assign(new THREE.Texture(), look),
    material = new THREE.MeshStandardMaterial({ map, roughnessMap: map }),
    scene = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), material)),
    parser = {
      json: { textures: [{ extensions: { EXT_texture_webp: { source: 0 } } }], images: [{ bufferView: 4 }] },
      associations: new Map([[map, { textures: 0 }]]),
      getDependency: async (_: string, view: number) => (view === 4 ? new Uint8Array(bytes).buffer : null),
    };
  return { material, map, gltf: { scene, parser } };
};

test("the same picture in two files is one picture, in every place it is worn", async () => {
  const had: Pictures = new Map(),
    [one, two, other] = [file([1, 2]), file([1, 2]), file([1, 3])];
  let gone = 0;
  two.map.addEventListener("dispose", () => {
    gone += 1;
  });
  for (const { gltf } of [one, two, other]) await alike(gltf, had);
  assert.equal(two.material.map, one.map);
  assert.equal(two.material.roughnessMap, one.map);
  assert.equal(other.material.map, other.map);
  assert.equal(gone, 1);
});

test("a picture that another texture of its file still shows stays open", async () => {
  const had: Pictures = new Map(),
    image = () => {
      const one = { open: true, close: () => void (one.open = false) };
      return one;
    },
    [one, two, three] = [file([1, 2]), file([1, 2]), file([1, 2])];
  one.map.image = image();
  for (const { map, material, gltf } of [two, three]) {
    map.image = image();
    const sibling = map.clone();
    if (map === two.map) sibling.wrapS = THREE.RepeatWrapping;
    material.normalMap = sibling;
    gltf.parser.associations.set(sibling, { textures: 0 });
  }
  for (const { gltf } of [one, two, three]) await alike(gltf, had);
  const open = (t: THREE.Texture | null) => (t?.image as { open: boolean } | undefined)?.open;
  assert.equal(two.material.map, one.map);
  assert.notEqual(two.material.normalMap, one.map);
  assert.equal(open(two.material.normalMap), true);
  assert.equal(three.material.normalMap, one.map);
  assert.equal(open(one.map), true);
  assert.equal(open(three.map), false);
});

test("the same picture worn in another way stays its own", async () => {
  const had: Pictures = new Map(),
    [one, two] = [file([1, 2]), file([1, 2], { colorSpace: THREE.SRGBColorSpace })];
  for (const { gltf } of [one, two]) await alike(gltf, had);
  assert.equal(one.material.map, one.map);
  assert.equal(two.material.map, two.map);
});

test("a transferred Basis view still shares identical pictures and keeps different ones apart", async () => {
  const had: Pictures = new Map(),
    [one, two, other] = [file([]), file([]), file([])];
  for (const item of [one, two, other]) {
    const bytes = new ArrayBuffer(8);
    bytes.transfer();
    item.gltf.parser.json = {
      textures: [{ extensions: { KHR_texture_basisu: { source: 0 } } }],
      images: [{ bufferView: 0 }],
      bufferViews: [{ buffer: 0, byteOffset: 1, byteLength: 1 }],
    };
    item.gltf.parser.getDependency = async (kind: string) =>
      kind === "buffer" ? new Uint8Array([item === one ? 5 : 6, item === other ? 2 : 1]).buffer : bytes;
    await alike(item.gltf, had);
  }
  assert.equal(two.material.map, one.map);
  assert.equal(other.material.map, other.map);
});

test("two files that bring the same material wear one", async () => {
  const had: Pictures = new Map(),
    [one, two, other] = [file([1, 2]), file([1, 2]), file([1, 2])];
  other.material.roughness = 0.2;
  const worn = ({ gltf }: { gltf: File }) => (gltf.scene.children[0] as THREE.Mesh).material;
  for (const { gltf } of [one, two, other]) await alike(gltf, had);
  assert.equal(worn(two), worn(one));
  assert.notEqual(worn(other), worn(one));
});
