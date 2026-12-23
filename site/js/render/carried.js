import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { box, coloured } from './bikes.js';

const MOST = 8;
const { cos, PI, sin } = Math;

function guitar() {
  const drum = (hex, r, high, x, z) =>
    coloured(new THREE.CylinderGeometry(r, r, high, 14).rotateX(PI / 2).translate(x, 0, z), hex);
  return mergeGeometries([
    drum('#9a5a2c', 0.19, 0.1, -0.14, 0),
    drum('#9a5a2c', 0.145, 0.1, 0.08, 0),
    drum('#2a1c14', 0.045, 0.012, 0, 0.052),
    box('#2a1c14', 0.52, 0.045, 0.035, 0.42, 0, 0.035),
    box('#9a5a2c', 0.13, 0.08, 0.03, 0.72, 0, 0.03),
  ]);
}

export function makeCarried(scene) {
  const mesh = new THREE.InstancedMesh(
    guitar(),
    new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.4 }),
    MOST,
  );
  mesh.count = 0;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);
  const at = new THREE.Object3D();
  return {
    begin() {
      mesh.count = 0;
    },
    guitar({ x, y, z, yaw }, scale) {
      if (mesh.count >= MOST) return;
      at.position.set(x + sin(yaw) * 0.2, y + 1.02 * scale, z + cos(yaw) * 0.2);
      at.rotation.set(0, yaw, 0.32, 'YXZ');
      at.updateMatrix();
      mesh.setMatrixAt(mesh.count++, at.matrix);
    },
    end() {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
