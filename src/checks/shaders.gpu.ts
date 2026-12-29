import { expect, test, vi } from "vitest";
import * as THREE from "three/webgpu";
import { color } from "three/tsl";

const size = 64;

async function picture(deferred: boolean, castShadow: boolean) {
  const renderer = Object.assign(new THREE.WebGPURenderer(), { deferShaderBuilds: deferred }),
    target = new THREE.RenderTarget(size, size),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(45, 1, 0.1, 20),
    light = new THREE.DirectionalLight(0xffffff, 3),
    ground = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial()),
    material = new THREE.MeshStandardNodeMaterial(),
    box = new THREE.Mesh(new THREE.BoxGeometry(), material),
    built = vi.fn();
  camera.position.set(4, 4, 6);
  camera.lookAt(0, 0.5, 0);
  light.position.set(-3, 5, 1);
  light.castShadow = true;
  light.shadow.autoUpdate = false;
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  box.position.y = 0.5;
  box.castShadow = castShadow;
  material.colorNode = color(0xff5511);
  scene.add(light, ground);
  try {
    await renderer.init();
    expect(renderer.backend).toHaveProperty("isWebGPUBackend", true);
    renderer.shadowMap.enabled = true;
    renderer.setRenderTarget(target);
    renderer.deferShaderBuilds = false;
    await renderer.compileAsync(scene, camera);
    renderer.render(scene, camera);
    renderer.deferShaderBuilds = deferred;
    renderer.debug.onNodeBuilderCreated = (_, renderObject) => {
      if ((renderObject as { object: THREE.Object3D }).object === box) built();
    };
    scene.add(box);
    light.shadow.needsUpdate = true;
    renderer.render(scene, camera);
    expect(built.mock.calls.length > 0).toBe(!deferred);
    for (let frame = 0; frame < 30; frame++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      renderer.render(scene, camera);
    }
    expect(built).toHaveBeenCalled();
    return Array.from(await renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size));
  } finally {
    box.geometry.dispose();
    ground.geometry.dispose();
    material.dispose();
    ground.material.dispose();
    light.shadow.dispose();
    target.dispose();
    await renderer.dispose();
  }
}

test("deferred shaders leave the first draw, then match the synchronous picture and shadow", async () => {
  const synchronous = await picture(false, true);
  expect(synchronous).not.toEqual(await picture(false, false));
  expect(await picture(true, true)).toEqual(synchronous);
});

test("stale and failed shader jobs do not block later builds", async () => {
  const renderer = Object.assign(new THREE.WebGPURenderer(), { deferShaderBuilds: true }),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(45, 1, 0.1, 20),
    geometry = new THREE.BoxGeometry(),
    meshes = ["disposed", "failed", "changed"].map((name) => {
      const material = new THREE.MeshBasicNodeMaterial();
      material.customProgramCacheKey = () => name;
      return new THREE.Mesh(name === "disposed" ? geometry.clone() : geometry, material);
    }),
    [disposed, failed, changed] = meshes,
    built = vi.fn(),
    errors = vi.spyOn(console, "error").mockImplementation(() => {});
  camera.position.z = 5;
  scene.add(...meshes);
  try {
    await renderer.init();
    expect(renderer.backend).toHaveProperty("isWebGPUBackend", true);
    renderer.debug.onNodeBuilderCreated = (_, renderObject) => {
      const { object } = renderObject as { object: (typeof meshes)[number] };
      if (!meshes.includes(object)) return;
      built(object === disposed ? "disposed" : object === failed ? "failed" : "changed", object.material.version);
      if (object === failed) throw new Error("shader test failure");
    };
    renderer.render(scene, camera);
    expect(built).not.toHaveBeenCalled();
    disposed.removeFromParent();
    disposed.geometry.dispose();
    disposed.material.dispose();
    changed.material.needsUpdate = true;
    for (let frame = 0; frame < 30; frame++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      renderer.render(scene, camera);
    }
    expect(built.mock.calls).toEqual([
      ["failed", failed.material.version],
      ["changed", changed.material.version],
    ]);
  } finally {
    for (const mesh of meshes) mesh.material.dispose();
    geometry.dispose();
    errors.mockRestore();
    await renderer.dispose();
  }
});
