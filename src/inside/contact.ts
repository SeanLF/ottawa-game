import * as THREE from "three";
import type { Put } from "./furnish";

const MORE = 0.32;
/** A soft shadow under everything that stands on the floor. */
export const contact = (puts: readonly Put[]) => {
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    size = new Float32Array(puts.length * 2),
    at = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    spot = new THREE.Vector3(),
    wide = new THREE.Vector3();
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    vertexShader:
      "attribute vec2 size; varying vec2 vAt; varying vec2 vSize; void main() { vSize = size; vAt = position.xz * size; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vAt; varying vec2 vSize; void main() { vec2 d = abs(vAt) - vSize * 0.5 + ${(MORE * 1.6).toFixed(2)}; float far = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); gl_FragColor = vec4(0.05, 0.035, 0.025, 0.5 * (1.0 - smoothstep(-0.12, ${(MORE * 1.6).toFixed(2)}, far))); }`,
  });
  const mesh = new THREE.InstancedMesh(plane, m, puts.length);
  puts.forEach((p, k) => {
    size.set([p.w + MORE * 2, p.d + MORE * 2], k * 2);
    mesh.setMatrixAt(
      k,
      at.compose(
        spot.set(p.x, p.z + 0.009, -p.y),
        turn.setFromAxisAngle(up, p.turn + Math.PI / 2),
        wide.set(p.w + MORE * 2, 1, p.d + MORE * 2),
      ),
    );
  });
  plane.setAttribute("size", new THREE.InstancedBufferAttribute(size, 2));
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  return mesh;
};
