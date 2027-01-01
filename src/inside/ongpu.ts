import * as THREE from "three/webgpu";
import { type Counter, tellsUploads } from "../gpu/uploaded.ts";

export const onGpu = async (size: number) => {
  const renderer = new THREE.WebGPURenderer({ antialias: false }),
    target = new THREE.RenderTarget(size, size),
    camera = new THREE.PerspectiveCamera(60, 1, 0.1, 50),
    faults: string[] = [];
  await renderer.init();
  tellsUploads(renderer.info as unknown as Counter);
  const { device } = renderer.backend as unknown as { device: GPUDevice };
  device.addEventListener("uncapturederror", ({ error }) => faults.push(error.message));
  return {
    renderer,
    camera,
    faults,
    drawn: async (scene: THREE.Scene): Promise<number[]> => {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      return [...(await renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size))] as number[];
    },
    end: async (): Promise<void> => {
      target.dispose();
      await renderer.dispose();
    },
  };
};
