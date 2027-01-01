import { expect, test } from "vitest";
import * as THREE from "three/webgpu";
import { Shell } from "./shell.ts";
import { onGpu } from "./ongpu.ts";

const SIZE = 32;
const room = (): Shell => {
  const s = new Shell();
  s.plate(
    {
      outer: [
        [-4, -4],
        [4, -4],
        [4, 4],
        [-4, 4],
      ],
      holes: [],
    } as unknown as Parameters<Shell["plate"]>[0],
    0,
    true,
    [0.9, 0.3, 0.2],
  );
  s.wall([-3, 3, 3, 3], 0, 3, [0.2, 0.4, 0.9]);
  s.wall([3, 3, 3, -3], 0, 3, [0.3, 0.9, 0.2]);
  return s;
};
const done = <T>(work: Generator<unknown, T>): T => {
  for (;;) {
    const { done: ended, value } = work.next();
    if (ended) return value as T;
  }
};
const look = (m: THREE.Material): THREE.Material => Object.assign(m, { vertexColors: true, side: THREE.DoubleSide });

test("walls held only on the chip look the same as walls with their lists, also in a new material, a second scene and after a pause", async () => {
  const gpu = await onGpu(SIZE),
    own = room().mesh(look(new THREE.MeshStandardMaterial())),
    sent = done(room().solid(look(new THREE.MeshStandardMaterial()))) as THREE.Mesh;
  gpu.camera.position.set(-2, 1.7, 2);
  gpu.camera.lookAt(1, 1, -2);
  const lit = (m: THREE.Mesh) => new THREE.Scene().add(new THREE.HemisphereLight(0xffffff, 0x444444, 3), m);
  const [a, b] = [lit(own), lit(sent)],
    first = await gpu.drawn(a);
  expect(new Set(first).size).toBeGreaterThan(3);
  expect(await gpu.drawn(b)).toEqual(first);
  expect(sent.geometry.attributes.position.array.length).toBe(0);
  expect(sent.geometry.index?.array.length).toBe(0);
  expect(own.geometry.attributes.position.array.length).toBeGreaterThan(0);

  sent.visible = false;
  await gpu.drawn(b);
  sent.visible = true;
  expect(await gpu.drawn(b)).toEqual(first);

  own.material = look(new THREE.MeshBasicMaterial());
  sent.material = look(new THREE.MeshBasicMaterial());
  const plain = await gpu.drawn(a);
  expect(plain).not.toEqual(first);
  expect(await gpu.drawn(b)).toEqual(plain);
  expect(await gpu.drawn(lit(new THREE.Mesh(sent.geometry, sent.material)))).toEqual(plain);
  expect(gpu.faults).toEqual([]);
  await gpu.end();
}, 60_000);
