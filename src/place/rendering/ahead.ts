import * as THREE from "three/webgpu";

export const compilePassObjects = (
  renderer: THREE.WebGPURenderer,
  pass: THREE.PassNode,
  scene: THREE.Scene,
  camera: THREE.Camera,
  meshes: THREE.Mesh[],
): Promise<void> => {
  const target = renderer.getRenderTarget(),
    mrt = renderer.getMRT(),
    group = new THREE.Group(),
    culled = meshes.map((mesh) => mesh.frustumCulled);
  group.children = meshes;
  group.matrixWorldAutoUpdate = false;
  pass.renderTarget.samples = 0;
  pass.renderTarget.texture.type = renderer.getOutputBufferType();
  if (pass.renderTarget.depthTexture) pass.renderTarget.depthTexture.type = THREE.FloatType;
  renderer.setRenderTarget(pass.renderTarget);
  renderer.setMRT(pass.getMRT());
  for (const mesh of meshes) mesh.frustumCulled = false;
  try {
    return renderer.compileAsync(group, camera.clone(), scene);
  } finally {
    for (const [i, mesh] of meshes.entries()) mesh.frustumCulled = culled[i];
    renderer.setRenderTarget(target);
    renderer.setMRT(mrt);
  }
};
