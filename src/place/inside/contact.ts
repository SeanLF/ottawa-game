import { attribute, float, length, positionGeometry, smoothstep, varying, vec2, vec3 } from "three/tsl";
import * as THREE from "three/webgpu";
import type { Put } from "./furnish.ts";

const MORE = 0.32;
export const contact = (puts: readonly Put[]) => {
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    size = new Float32Array(puts.length * 2),
    at = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    spot = new THREE.Vector3(),
    wide = new THREE.Vector3(),
    sizes = attribute<"vec2">("size", "vec2"),
    across = varying(positionGeometry.xz.mul(sizes)),
    extent = varying(sizes),
    d = across.abs().sub(extent.mul(0.5)).add(0.51),
    far = length(d.max(vec2(0))).add(d.x.max(d.y).min(0)),
    m = new THREE.MeshBasicNodeMaterial();
  Object.assign(m, {
    transparent: true,
    depthWrite: false,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    colorNode: vec3(0.05, 0.035, 0.025),
    opacityNode: float(0.5).mul(smoothstep(-0.12, 0.51, far).oneMinus()),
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
  mesh.computeBoundingSphere();
  mesh.visible = puts.length > 0;
  return mesh;
};
