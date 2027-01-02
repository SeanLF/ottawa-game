import * as THREE from "three";
import { joined, type Run, runs } from "../../../base/design/index-runs.ts";

export interface Cut {
  shape: THREE.BufferGeometry;
  shade?: THREE.BufferGeometry;
}
type Shade = (shape: THREE.BufferGeometry) => THREE.BufferGeometry | undefined;
const SHORT = 65536;

const partOf = (g: THREE.BufferGeometry, corners: THREE.TypedArray, { from, to, low, high }: Run) => {
  const own = new THREE.BufferGeometry(),
    shared = new Map<THREE.InterleavedBuffer, THREE.InterleavedBuffer>();
  for (const [name, a] of Object.entries(g.attributes)) {
    if (a instanceof THREE.InterleavedBufferAttribute) {
      const { array, stride } = a.data,
        part = shared.get(a.data) ?? new THREE.InterleavedBuffer(array.subarray(low * stride, high * stride), stride);
      shared.set(a.data, part);
      own.setAttribute(name, new THREE.InterleavedBufferAttribute(part, a.itemSize, a.offset, a.normalized));
    } else
      own.setAttribute(
        name,
        new THREE.BufferAttribute(a.array.subarray(low * a.itemSize, high * a.itemSize), a.itemSize, a.normalized),
      );
  }
  const index = high - low < SHORT ? new Uint16Array(to - from) : new Uint32Array(to - from);
  for (let k = from; k < to; k += 1) index[k - from] = corners[k] - low;
  own.setIndex(new THREE.BufferAttribute(index, 1));
  return own;
};

const shadeOf = (shape: THREE.BufferGeometry, low: number, parts: readonly (Cut & { run: Run })[]) => {
  if (!parts.some(({ shade }) => shade)) return undefined;
  const all = new THREE.BufferGeometry(),
    lists = parts.map(({ run, shape: own, shade }) => ({ to: run.low - low, corners: (shade ?? own).index!.array })),
    index = new Uint16Array(lists.reduce((sum, { corners }) => sum + corners.length, 0));
  let at = 0;
  for (const { to, corners } of lists) {
    for (let k = 0; k < corners.length; k += 1) index[at + k] = corners[k] + to;
    at += corners.length;
  }
  for (const [name, a] of Object.entries(shape.attributes)) all.setAttribute(name, a);
  all.setIndex(new THREE.BufferAttribute(index, 1));
  all.boundingSphere = shape.boundingSphere;
  return all;
};

export function* cuts(
  g: THREE.BufferGeometry,
  { most, whole }: { most: number; whole: boolean },
  shade: Shade,
): Generator<Cut | null> {
  const corners = g.index?.array ?? Uint32Array.from({ length: g.attributes.position.count }, (_, k) => k),
    list = runs(corners, most);
  for (const group of whole ? joined(list, SHORT - 1) : list.map((run) => [run])) {
    const parts: (Cut & { run: Run })[] = [];
    for (const run of group) {
      const shape = partOf(g, corners, run);
      shape.computeBoundingSphere();
      parts.push({ run, shape, shade: shade(shape) });
      if (group.length > 1) yield null;
    }
    if (parts.length === 1) {
      yield { shape: parts[0].shape, shade: parts[0].shade };
      continue;
    }
    const low = Math.min(...group.map((run) => run.low)),
      high = Math.max(...group.map((run) => run.high)),
      shape = partOf(g, corners, { from: group[0].from, to: group.at(-1)!.to, low, high });
    shape.boundingSphere = parts.reduce((ball, part) => ball.union(part.shape.boundingSphere!), new THREE.Sphere());
    yield { shape, shade: shadeOf(shape, low, parts) };
  }
}
