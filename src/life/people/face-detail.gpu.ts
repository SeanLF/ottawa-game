import { texture, uv } from "three/tsl";
import * as THREE from "three/webgpu";
import { afterEach, expect, test, vi } from "vitest";
import { deviceOf } from "../../place/rendering/device.ts";
import { fineUniforms } from "./face-detail.ts";

const MOMENTS = 14,
  SIZE = 8;
afterEach(() => {
  vi.restoreAllMocks();
});
const spans = (): THREE.Texture =>
  Object.assign(new THREE.DataTexture(new Uint16Array(4).fill(THREE.DataUtils.toHalfFloat(1)), 1, 1), {
    type: THREE.HalfFloatType,
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearFilter,
    needsUpdate: true,
  });
test.each([
  ["a face that has come, then one that has not", false],
  ["a face that has not come, then one that has", true],
])("a shader built in steps holds while the person drawn changes from %s", async (_, turned) => {
  const faults: string[] = [],
    dark: number[] = [];
  vi.spyOn(console, "error").mockImplementation((...said) => {
    faults.push(said.join(" "));
  });
  const renderer = new THREE.WebGPURenderer({ antialias: false }),
    target = new THREE.RenderTarget(SIZE, SIZE),
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  await renderer.init();
  camera.position.z = 2;
  let clock = 0;
  vi.spyOn(performance, "now").mockImplementation(() => (clock += 1000));
  for (let moment = 0; moment < MOMENTS; moment += 1) {
    const [come, missing] = [spans(), fineUniforms().uSpan.value],
      [before, after] = turned ? [missing, come] : [come, missing],
      node = texture(before),
      material = new THREE.MeshBasicNodeMaterial(),
      scene = new THREE.Scene();
    material.colorNode = node.sample(uv()).add(1);
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(4, 4), material));
    renderer.setRenderTarget(target);
    const work = renderer.compileAsync(scene, camera);
    for (let k = 0; k < moment; k += 1)
      await new Promise((done) => {
        requestAnimationFrame(() => setTimeout(done, 1));
      });
    node.value = after;
    await work;
    renderer.render(scene, camera);
    const [red] = await renderer.readRenderTargetPixelsAsync(target, 4, 4, 1, 1);
    if (red < 200) dark.push(moment);
  }
  expect({ faults, dark }).toEqual({ faults: [], dark: [] });
});
test("a face given back as soon as it was sent, while its shader may still be built, takes nothing from the next one, and leaves no picture behind", async () => {
  const faults: string[] = [],
    dark: number[] = [],
    renderer = new THREE.WebGPURenderer({ antialias: false }),
    target = new THREE.RenderTarget(SIZE, SIZE),
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  vi.spyOn(console, "error").mockImplementation((...said) => {
    faults.push(said.join(" "));
  });
  await renderer.init();
  deviceOf(renderer).addEventListener("uncapturederror", ({ error }) => {
    faults.push(error.message);
  });
  camera.position.z = 2;
  renderer.setRenderTarget(target);
  let clock = 0;
  vi.spyOn(performance, "now").mockImplementation(() => (clock += 1000));
  const scene = new THREE.Scene(),
    left: number[] = [];
  for (let moment = 0; moment < MOMENTS; moment += 1) {
    const node = texture(fineUniforms().uSpan.value);
    node.onObjectUpdate(({ object }) => object?.userData.face as THREE.Texture);
    const material = new THREE.MeshBasicNodeMaterial(),
      stand = () => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), material),
          face = spans();
        mesh.userData.face = face;
        scene.add(mesh);
        return () => {
          scene.remove(mesh);
          mesh.geometry.dispose();
          face.dispose();
        };
      };
    material.colorNode = node.sample(uv()).add(1);
    const first = stand();
    let sent = false;
    (scene.children[0].userData.face as THREE.Texture).onUpdate = () => {
      sent = true;
    };
    const work = renderer.compileAsync(scene, camera);
    for (let k = 0; k < moment || !sent; k += 1)
      await new Promise((done) => {
        requestAnimationFrame(() => setTimeout(done, 1));
      });
    first();
    const second = stand();
    renderer.render(scene, camera);
    await work;
    renderer.render(scene, camera);
    const [red] = await renderer.readRenderTargetPixelsAsync(target, 4, 4, 1, 1);
    if (red < 200) dark.push(moment);
    second();
    left.push(renderer.info.memory.textures);
  }
  expect({ faults, dark }).toEqual({ faults: [], dark: [] });
  expect(left).toEqual(left.map(() => left[0]));
});
