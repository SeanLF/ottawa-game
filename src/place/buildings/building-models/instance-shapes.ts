import { type BufferAttribute, InstancedMesh, Matrix4, Mesh, type Object3D } from "three";
import { type Shape, shapeOf } from "./model-collision.ts";

const placesOf = (mesh: Mesh): Matrix4[] =>
  mesh instanceof InstancedMesh
    ? Array.from({ length: mesh.count }, (_, k) => {
        const own = new Matrix4();
        mesh.getMatrixAt(k, own);
        return own.premultiply(mesh.matrixWorld);
      })
    : [mesh.matrixWorld];
export const drawnShape = (...roots: readonly Object3D[]): Shape => {
  const parts: Parameters<typeof shapeOf>[0][number][] = [];
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const { index, attributes } = o.geometry,
        position = attributes.position as BufferAttribute,
        faces = index?.array ?? Uint32Array.from({ length: position.count }, (_, k) => k);
      for (const matrix of placesOf(o)) parts.push({ position, index: faces, matrix });
    });
  }
  return shapeOf(parts);
};
