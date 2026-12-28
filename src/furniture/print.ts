import type { BufferGeometry } from "three";

export const PRINT = 11;
const BARE = 0.98,
  NEAR = 0.03,
  SUNK = 0.004,
  DEPTH = 20,
  ALONG = 0.95;
export const codeOf = (alpha: number): number => Math.floor((alpha * 255) / 16 + 0.02);
export const backed = (g: BufferGeometry): BufferGeometry => {
  const at = g.getAttribute("position"),
    out = g.getAttribute("normal"),
    dye = g.getAttribute("dye"),
    all = Array.from({ length: at.count }, (_, k) => k),
    bare = all.filter((k) => codeOf(dye.getW(k)) === PRINT && Math.min(dye.getX(k), dye.getY(k), dye.getZ(k)) > BARE),
    rest = bare.length ? all.filter((k) => codeOf(dye.getW(k)) < PRINT) : [];
  for (const k of bare) {
    const n = [out.getX(k), out.getY(k), out.getZ(k)];
    let best = -1,
      least = Infinity;
    for (const q of rest) {
      if (n[0] * out.getX(q) + n[1] * out.getY(q) + n[2] * out.getZ(q) < ALONG) continue;
      const d = [at.getX(k) - at.getX(q), at.getY(k) - at.getY(q), at.getZ(k) - at.getZ(q)],
        over = d[0] * n[0] + d[1] * n[1] + d[2] * n[2],
        far = Math.hypot(...d) + DEPTH * Math.abs(over);
      if (over < -SUNK || over > NEAR || far >= least) continue;
      least = far;
      best = q;
    }
    if (best >= 0) dye.setXYZ(k, dye.getX(best), dye.getY(best), dye.getZ(best));
  }
  return g;
};
