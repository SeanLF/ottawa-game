import { BufferGeometry, type Mesh, Vector3 } from "three";

/** Where his eyes are in his resting body, measured in Male_Adult_08. */
export const EYE = new Vector3(0, 1.686, 0.094);
/** What is seen of him: all, all but his head, neither head nor arms, for what he holds brings arms of its own, only his right arm, or, while he lies there and would look into his own collar, his arms and legs. */
export type Seen = "whole" | "headless" | "armless" | "arm" | "limbs";
const GONE = {
  headless: /^(neck|head|lid)/,
  armless: /^(neck|head|lid|upperarm|lowerarm|hand)/,
  arm: /^(?!(upperarm|lowerarm|hand)_r)/,
  limbs: /^(neck|head|lid|spine|clavicle)/,
};
/** The corners of all triangles that do not hang on these bones. */
export const without = (shape: BufferGeometry, bones: ReadonlySet<number>): number[] => {
  const joints = shape.getAttribute("joints"),
    shares = shape.getAttribute("shares"),
    index = shape.index,
    keep: number[] = [];
  const off = (v: number): boolean => {
    let sum = 0;
    for (let q = 0; q < 3; q += 1)
      if (bones.has(Math.round(joints.getComponent(v, q)))) sum += shares.getComponent(v, q);
    return sum > 0.5;
  };
  for (let k = 0, n = index?.count ?? joints.count; k + 2 < n; k += 3) {
    const t = [k, k + 1, k + 2].map((i) => index?.getX(i) ?? i);
    if (!t.some(off)) keep.push(...t);
  }
  return keep;
};
/** The fine face hangs on the skin and goes with the head. */
export const masked = (mesh: Mesh, shown: boolean): void => {
  for (const face of mesh.children) face.visible = shown;
};
/** For his own eyes his body has no head, or they would look at it from inside. His coat of the season brings another shape, so this is asked for in every picture. */
export const headless = (names: readonly string[]) => {
  const whole = new WeakMap<BufferGeometry, BufferGeometry>(),
    cuts = Object.fromEntries(
      Object.entries(GONE).map(([seen, gone]) => [
        seen,
        {
          bones: new Set(names.flatMap((n, k) => (gone.test(n) ? [k] : []))),
          made: new WeakMap<BufferGeometry, BufferGeometry>(),
        },
      ]),
    ) as Record<keyof typeof GONE, { bones: Set<number>; made: WeakMap<BufferGeometry, BufferGeometry> }>;
  const cut = (shape: BufferGeometry, seen: keyof typeof GONE): BufferGeometry => {
    const { bones, made } = cuts[seen],
      had = made.get(shape);
    if (had) return had;
    const out = new BufferGeometry();
    for (const [name, a] of Object.entries(shape.attributes)) out.setAttribute(name, a);
    out.setIndex(without(shape, bones));
    made.set(shape, out);
    shape.addEventListener("dispose", () => {
      out.dispose();
    });
    whole.set(out, shape);
    return out;
  };
  return (mesh: Mesh, seen: Seen): void => {
    const full = whole.get(mesh.geometry) ?? mesh.geometry,
      to = seen === "whole" ? full : cut(full, seen);
    if (mesh.geometry !== to) mesh.geometry = to;
    masked(mesh, seen === "whole");
  };
};
