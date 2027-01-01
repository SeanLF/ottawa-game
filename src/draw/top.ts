import type { BufferGeometry } from "three";

export const topOf = (shape: BufferGeometry): number => {
  if (!shape.boundingBox) shape.computeBoundingBox();
  return shape.boundingBox?.max.y ?? -Infinity;
};
export const drawnTall = <T>(rows: readonly T[], shapes: readonly BufferGeometry[], levels: number) =>
  rows.map((row, k) => ({ ...row, tall: topOf(shapes[k * levels]) }));
export const topWithin = (
  shape: BufferGeometry,
  [ahead, aside, half, wide]: readonly [number, number, number, number],
): number => {
  const at = shape.getAttribute("position");
  let top = -Infinity;
  for (let k = 0; k < at.count; k += 1)
    if (Math.abs(at.getX(k) - ahead) <= half && Math.abs(-at.getZ(k) - aside) <= wide / 2)
      top = Math.max(top, at.getY(k));
  return top;
};
