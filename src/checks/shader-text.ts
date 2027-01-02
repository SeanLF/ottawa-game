import * as THREE from "three/webgpu";

const SIZE = 32;
export const drawnAlone = async (meshes: readonly THREE.Mesh[]) => {
  const renderer = new THREE.WebGPURenderer({ antialias: false }),
    target = new THREE.RenderTarget(SIZE, SIZE, { type: THREE.FloatType }),
    scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10),
    texts: string[] = [],
    seen: number[][] = [];
  let builds = 0;
  camera.position.z = 3;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 2), ...meshes);
  try {
    await renderer.init();
    renderer.setRenderTarget(target);
    renderer.debug.onNodeBuilderCreated = () => {
      builds += 1;
    };
    for (const mesh of meshes) {
      for (const other of meshes) other.visible = other === mesh;
      renderer.render(scene, camera);
      seen.push(Array.from(await renderer.readRenderTargetPixelsAsync(target, SIZE / 2, SIZE / 2, 1, 1)));
    }
    const drawn = builds;
    for (const mesh of meshes) {
      mesh.visible = true;
      const { fragmentShader } = await renderer.debug.getShaderAsync(scene, camera, mesh);
      texts.push(String(fragmentShader).replace(/NodeBuffer_\d+/g, "NodeBuffer"));
    }
    return { texts, seen, builds: drawn };
  } finally {
    target.dispose();
    await renderer.dispose();
  }
};
