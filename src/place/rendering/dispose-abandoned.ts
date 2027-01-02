import * as THREE from "three/webgpu";

export const unlessLeft = async (
  work: Promise<unknown>,
  meshes: readonly THREE.Mesh[],
  left: () => boolean,
): Promise<void> => {
  try {
    await work;
  } finally {
    if (left())
      for (const mesh of meshes)
        if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
        else mesh.geometry.dispose();
  }
};
