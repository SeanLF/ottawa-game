import { BufferGeometry, type Mesh, Vector3 } from "three";

/** Where his eyes are in his resting body, measured in Male_Adult_08. */
export const EYE = new Vector3(0, 1.686, 0.094);
const TOP = /^(neck|head|lid)/;
/** The corners of all triangles that do not hang on these bones. */
export const without = (shape: BufferGeometry, bones: ReadonlySet<number>): number[] => {
  const joints = shape.getAttribute("joints"), shares = shape.getAttribute("shares"), index = shape.index, keep: number[] = [];
  const off = (v: number): boolean => { let sum = 0; for (let q = 0; q < 3; q += 1) if (bones.has(Math.round(joints.getComponent(v, q)))) sum += shares.getComponent(v, q); return sum > 0.5; };
  for (let k = 0, n = index?.count ?? joints.count; k + 2 < n; k += 3) { const t = [k, k + 1, k + 2].map((i) => index?.getX(i) ?? i); if (!t.some(off)) keep.push(...t); }
  return keep;
};
/** For his own eyes his body has no head, or they would look at it from inside. His coat of the season brings another shape, so this is asked for in every picture. */
export const headless = (names: readonly string[]) => {
  const bones = new Set(names.flatMap((n, k) => (TOP.test(n) ? [k] : []))), cut = new WeakMap<BufferGeometry, BufferGeometry>(), whole = new WeakMap<BufferGeometry, BufferGeometry>();
  const made = (shape: BufferGeometry): BufferGeometry => { const out = new BufferGeometry(); for (const [name, a] of Object.entries(shape.attributes)) out.setAttribute(name, a); out.setIndex(without(shape, bones)); cut.set(shape, out); whole.set(out, shape); return out; };
  return (mesh: Mesh, own: boolean): void => { const now = mesh.geometry, full = whole.get(now); if (own && !full) mesh.geometry = cut.get(now) ?? made(now); else if (!own && full) mesh.geometry = full; };
};
