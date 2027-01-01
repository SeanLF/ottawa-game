import { afterAll, beforeAll, expect, test } from "vitest";
import * as THREE from "three/webgpu";
import { roomShaders } from "../draw/room-shaders.ts";
import { begin } from "./index.ts";

const SCENES = 4;
let picture: Awaited<ReturnType<typeof begin>>;
beforeAll(async () => {
  picture = await begin(document.createElement("canvas"));
  picture.real.setSize(64, 64, false);
});
afterAll(() => picture.real.dispose());

const lit = () => {
  const scene = new THREE.Scene(),
    box = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  scene.add(box, new THREE.PointLight(0xffffff, 10));
  return { scene, box };
};
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 10);
camera.position.z = 3;
const lists = (): number => picture.real.info.memory.storageAttributes;

test("the lamp lists of a scene leave with it", async () => {
  const before = lists();
  for (let k = 0; k < SCENES; k += 1) {
    const { scene, box } = lit();
    picture.real.render(scene, camera);
    expect(lists()).toBeGreaterThan(before);
    box.geometry.dispose();
    box.material.dispose();
    picture.drop(scene);
    await expect.poll(lists).toBe(before);
  }
});
test("a scene let go while its shaders are built leaves no lamp lists", async () => {
  const before = lists(),
    { scene, box } = lit(),
    work = roomShaders(scene, camera, [box]);
  await expect.poll(lists).toBeGreaterThan(before);
  picture.drop(scene);
  await work;
  await expect.poll(lists).toBe(before);
});
