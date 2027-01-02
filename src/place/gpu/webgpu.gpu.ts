import { WebGPURenderer } from "three/webgpu";
import { expect, test } from "vitest";

test("renders on the real WebGPU backend", async () => {
  const renderer = new WebGPURenderer({ antialias: false });
  await renderer.init();
  try {
    expect((renderer.backend as unknown as { isWebGPUBackend: boolean }).isWebGPUBackend).toBe(true);
  } finally {
    await renderer.dispose();
  }
});
