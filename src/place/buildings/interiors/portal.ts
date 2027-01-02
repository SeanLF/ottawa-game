import * as THREE from "three";
import type { Aperture } from "../../../base/contracts/picture.ts";

export type Opening = Aperture;
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const CLOSE = 0.5;

export const portal = (renderer: Pick<THREE.WebGLRenderer, "getDrawingBufferSize">) => {
  const size = new THREE.Vector2(),
    corner = new THREE.Vector4(),
    whole = new THREE.Matrix4();
  const boxOf = (camera: THREE.PerspectiveCamera, o: Opening): Box | null => {
    camera.updateMatrixWorld();
    renderer.getDrawingBufferSize(size);
    whole.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    let x0 = 1,
      x1 = -1,
      y0 = 1,
      y1 = -1,
      behind = 0;
    for (let k = 0; k < 4; k += 1) {
      const s = k & 1 ? o.half : -o.half,
        z = k & 2 ? o.high : o.low;
      corner.set(o.at[0] + o.out[1] * s, z, -(o.at[1] - o.out[0] * s), 1).applyMatrix4(whole);
      if (corner.w < camera.near) {
        behind += 1;
        continue;
      }
      const x = Math.max(-1, Math.min(1, corner.x / corner.w)),
        y = Math.max(-1, Math.min(1, corner.y / corner.w));
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    if (behind === 4) {
      const off = (camera.position.x - o.at[0]) * o.out[0] + (-camera.position.z - o.at[1]) * o.out[1];
      if (Math.abs(off) > CLOSE) return null;
    }
    if (behind) {
      x0 = y0 = -1;
      x1 = y1 = 1;
    }
    const x = Math.floor(((x0 + 1) / 2) * size.x),
      y = Math.floor(((y0 + 1) / 2) * size.y),
      w = Math.ceil(((x1 + 1) / 2) * size.x) - x,
      h = Math.ceil(((y1 + 1) / 2) * size.y) - y;
    return w > 1 && h > 1 ? { x, y, w, h } : null;
  };
  return { boxOf };
};
export type Portal = ReturnType<typeof portal>;

export const beyond = (() => {
  const plane = new THREE.Plane(),
    clip = new THREE.Vector4(),
    far = new THREE.Vector4(),
    point = new THREE.Vector3();
  return (camera: THREE.PerspectiveCamera, opening: Opening): void => {
    camera.updateMatrixWorld();
    const { at, out } = opening;
    point.set(at[0], 0, -at[1]);
    plane.setFromNormalAndCoplanarPoint(plane.normal.set(out[0], 0, -out[1]), point);
    if (plane.distanceToPoint(camera.position) > 0) plane.negate();
    if (plane.distanceToPoint(camera.position) > -CLOSE) return;
    plane.constant -= 0.2;
    plane.applyMatrix4(camera.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    far.set(Math.sign(clip.x), Math.sign(clip.y), 1, 1).applyMatrix4(camera.projectionMatrixInverse);
    const gl = camera.coordinateSystem === THREE.WebGLCoordinateSystem,
      e = camera.projectionMatrix.elements,
      scale = clip.dot(far);
    if (scale <= 0) return;
    clip.multiplyScalar((gl ? 2 : 1) / scale);
    e[2] = clip.x;
    e[6] = clip.y;
    e[10] = clip.z + Number(gl);
    e[14] = clip.w;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  };
})();
