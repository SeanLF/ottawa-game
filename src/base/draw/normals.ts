import { BufferAttribute, type BufferGeometry, Int8BufferAttribute, type Int16BufferAttribute } from "three";

type Given = BufferGeometry["attributes"][string];
const made = new WeakMap<Given, BufferAttribute>();
export const short = (
  normal: Given,
  Kind: typeof Int8BufferAttribute | typeof Int16BufferAttribute = Int8BufferAttribute,
): BufferAttribute => {
  const { count } = normal,
    to = new Kind(count * 4, 4, true);
  for (let k = 0; k < count; k += 1) {
    const x = normal.getX(k),
      y = normal.getY(k),
      z = normal.getZ(k),
      most = Math.max(1, Math.abs(x), Math.abs(y), Math.abs(z));
    to.setXYZ(k, x / most, y / most, z / most);
  }
  return to;
};
export const shortNormals = <G extends BufferGeometry>(g: G): G => {
  const { normal } = g.attributes;
  if (!(normal instanceof BufferAttribute) || !(normal.array instanceof Float32Array) || !normal.count) return g;
  const to = made.get(normal) ?? short(normal);
  made.set(normal, to);
  g.setAttribute("normal", to);
  return g;
};
