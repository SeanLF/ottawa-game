import { expect, test } from "vitest";
import * as THREE from "three/webgpu";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { type GLTF, GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { alike, type Pictures } from "./alike.ts";
import { onGpu } from "./ongpu.ts";

const SIZE = 32,
  PICTURE = 64,
  STRIPE = 8;
const striped = (colour: string): THREE.Texture => {
  const sheet = new OffscreenCanvas(PICTURE, PICTURE),
    pen = sheet.getContext("2d") as OffscreenCanvasRenderingContext2D;
  for (let x = 0; x < PICTURE; x += STRIPE) {
    pen.fillStyle = x % (STRIPE * 2) ? colour : "#ffffff";
    pen.fillRect(x, 0, STRIPE, PICTURE);
  }
  return Object.assign(new THREE.CanvasTexture(sheet), { colorSpace: THREE.SRGBColorSpace, flipY: false });
};
const packed = async (shape: THREE.BufferGeometry, colour: string): Promise<ArrayBuffer> =>
  (await new GLTFExporter().parseAsync(
    new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map: striped(colour) })) as never,
    { binary: true },
  )) as ArrayBuffer;
const mapOf = ({ scene }: GLTF): THREE.Texture | null => {
  let map: THREE.Texture | null = null;
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) ({ map } = o.material as THREE.MeshStandardMaterial);
  });
  return map;
};

test("a model that wears the picture of another file looks as with its own, and the chip holds the picture once", async () => {
  const gpu = await onGpu(SIZE),
    files = [
      await packed(new THREE.BoxGeometry(2, 2, 2), "#884422"),
      await packed(new THREE.SphereGeometry(1.3), "#884422"),
      await packed(new THREE.ConeGeometry(1.3, 2), "#224488"),
    ],
    open = () => Promise.all(files.map((f) => new GLTFLoader().parseAsync(f.slice(0), ""))),
    lit = ({ scene }: GLTF) =>
      new THREE.Scene().add(new THREE.HemisphereLight(0xffffff, 0x888888, 3), scene as unknown as THREE.Object3D);
  gpu.camera.position.set(1, 1, 4);
  gpu.camera.lookAt(0, 0, 0);
  const own = await open(),
    wanted = [];
  for (const one of own) wanted.push(await gpu.drawn(lit(one)));
  expect(new Set(wanted.map(String)).size).toBe(files.length);

  const had: Pictures = new Map(),
    once = await open();
  for (const one of once) await alike(one, had);
  const [box, ball, cone] = once.map(mapOf);
  expect(ball).toBe(box);
  expect(cone).not.toBe(box);
  const before = gpu.renderer.info.memory.textures,
    seen = [];
  for (const one of once) seen.push(await gpu.drawn(lit(one)));
  expect(seen).toEqual(wanted);
  expect(gpu.renderer.info.memory.textures - before).toBe(2);
  expect(gpu.faults).toEqual([]);
  await gpu.end();
}, 60_000);
