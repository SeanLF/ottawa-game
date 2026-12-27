import * as THREE from "three/webgpu";
import type { Light } from "../sky/light";
import { dressed, missing } from "./dress";
import { sky } from "./sky";
import { standIn } from "./standin";

type Draw = Parameters<THREE.WebGPURenderer["renderObject"]>;
class Renderer extends THREE.WebGPURenderer {
  override renderObject(...[object, scene, camera, geometry, material, ...rest]: Draw): void {
    const mine = dressed(material, object);
    if (mine && geometry.getAttribute("position")) super.renderObject(object, scene, camera, geometry, mine, ...rest);
  }
}
const DEEP = 2,
  TELLS = 8000;
export const begin = async (canvas: HTMLCanvasElement) => {
  const real = new Renderer({ canvas, antialias: true, powerPreference: "high-performance" });
  canvas.getContext("webgpu");
  await real.init();
  if (!("isWebGPUBackend" in real.backend)) throw new Error("this browser has no WebGPU");
  const { queue } = (real.backend as unknown as { device: GPUDevice }).device,
    renderer = standIn(real as THREE.WebGPURenderer);
  let waiting = 0;
  Object.assign(real.shadowMap, { enabled: true, type: THREE.PCFShadowMap });
  real.toneMapping = THREE.NeutralToneMapping;
  setTimeout(() => {
    console.info("not drawn on WebGPU:", JSON.stringify(missing()));
  }, TELLS);
  return {
    real,
    renderer,
    sky,
    look: (light: () => Light, sun: THREE.DirectionalLight) => ({
      render: (scene: THREE.Scene, camera: THREE.Camera, _now: number, longer = 1): void => {
        if (waiting >= DEEP) return;
        if (renderer.shadowMap.needsUpdate) sun.shadow.needsUpdate = true;
        renderer.shadowMap.needsUpdate = false;
        real.toneMappingExposure = light().exposure * longer;
        real.render(scene, camera);
        waiting += 1;
        void queue.onSubmittedWorkDone().then(() => {
          waiting -= 1;
        });
      },
    }),
  };
};
