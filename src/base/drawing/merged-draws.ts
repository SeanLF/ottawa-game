import type * as THREE from "three";
import { idsIn, listsOf } from "./batch.ts";

export const together = (bed: THREE.BatchedMesh): void => {
  const lists = listsOf(bed),
    update = lists._updateDrawParameters.bind(bed);
  lists._updateDrawParameters = (camera, geometry, material, format, order) => {
    const fresh = lists._visibilityChanged;
    update(camera, geometry, material, format, order);
    if (!fresh || format !== "merged" || bed.perObjectFrustumCulled || bed.sortObjects) return;
    const ids = idsIn(order),
      shapes = new Map<number, { start: number; count: number; ids: number[] }>();
    let from = 0;
    for (let k = 0; k < lists._mergedDrawCount; k += 1) {
      const shape = bed.getGeometryIdAt(ids[from]),
        next = from + lists._mergedDrawInstanceCounts[k],
        had = shapes.get(shape);
      if (had) had.ids.push(...ids.subarray(from, next));
      else
        shapes.set(shape, {
          start: lists._mergedDrawStarts[k],
          count: lists._mergedDrawCounts[k],
          ids: [...ids.subarray(from, next)],
        });
      from = next;
    }
    from = 0;
    let draw = 0;
    for (const shape of shapes.values()) {
      lists._mergedDrawStarts[draw] = shape.start;
      lists._mergedDrawCounts[draw] = shape.count;
      lists._mergedDrawInstanceCounts[draw] = shape.ids.length;
      ids.set(shape.ids, from);
      from += shape.ids.length;
      draw += 1;
    }
    lists._mergedDrawCount = draw;
  };
};
