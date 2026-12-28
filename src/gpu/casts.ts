import { type BufferGeometry, Mesh, type Object3D } from "three";

export const casts = (
  object: Object3D,
  shape: BufferGeometry,
  casting: boolean,
  draw: (shape: BufferGeometry) => void,
): void => {
  const full = object.userData.casts as BufferGeometry | undefined;
  if (!casting || !full || !(object instanceof Mesh)) {
    draw(shape);
    return;
  }
  const own = object.geometry as BufferGeometry;
  object.geometry = full;
  try {
    draw(full);
  } finally {
    object.geometry = own;
  }
};
