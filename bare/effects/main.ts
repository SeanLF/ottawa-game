import * as THREE from "three";
import { WebGPURenderer, type NodeMaterial } from "three/webgpu";
import { effects } from "../../src/gpu/effects";
import type { Told } from "../../src/gpu/effects/told";
import { cases } from "./cases";

const SIZE = 256,
  name = new URLSearchParams(location.search).get("name") ?? "",
  one = cases[name];
const read = (canvas: HTMLCanvasElement): Uint8ClampedArray => {
  const flat = document.createElement("canvas"),
    pen = flat.getContext("2d");
  flat.width = flat.height = SIZE;
  if (!pen) throw new Error("no canvas");
  pen.drawImage(canvas, 0, 0, SIZE, SIZE);
  return pen.getImageData(0, 0, SIZE, SIZE).data;
};
const say = (result: unknown): void => {
  document.body.dataset.result = JSON.stringify(result);
};
const run = async () => {
  const effect = effects[name];
  if (!one || !effect) throw new Error(`no case or no effect called "${name}"`);
  const { mesh, camera } = one(),
    old = mesh.material as THREE.ShaderMaterial;
  if (old.name !== name) throw new Error(`the old material is called "${old.name}"`);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.2, 0.25, 0.3);
  mesh.visible = false;
  scene.add(mesh);
  const gl = new THREE.WebGLRenderer({ preserveDrawingBuffer: true }),
    gpu = new WebGPURenderer({ alpha: false });
  await gpu.init();
  const views = [gl, gpu] as const;
  for (const r of views) {
    r.setPixelRatio(1);
    r.setSize(SIZE, SIZE);
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    document.body.append(r.domElement);
  }
  const shot = (r: (typeof views)[number]): Uint8ClampedArray => {
    r.render(scene, camera);
    return read(r.domElement);
  };
  const [bareOld, bareNew] = [shot(gl), shot(gpu)];
  mesh.visible = true;
  const before = shot(gl);
  mesh.material = effect(old.uniforms as Told) as NodeMaterial;
  const after = shot(gpu);
  let differs = 0,
    drawnOld = 0,
    drawnNew = 0;
  for (let k = 0; k < before.length; k += 1) {
    differs += Math.abs(before[k] - after[k]);
    drawnOld += Math.abs(before[k] - bareOld[k]);
    drawnNew += Math.abs(after[k] - bareNew[k]);
  }
  say({ name, old: drawnOld, new: drawnNew, apart: differs / Math.max(1, drawnOld) });
};
run().catch((error: unknown) => {
  say({ name, error: String(error) });
});
