import type { Renderer } from "three/webgpu";

export const deviceOf = ({ backend }: Pick<Renderer, "backend">): GPUDevice => {
  if ("device" in backend && backend.device instanceof GPUDevice) return backend.device;
  throw new Error("the picture is not drawn with WebGPU");
};
