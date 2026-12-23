import { gunzip } from './bytes.js';
import { decodeLots } from './lots.js';

export async function decodePlan(D, venues) {
  const [bld, tree, blk, bo, bp, bi, cx, gt, bd] = await Promise.all(
    ['bld', 'tree', 'blk', 'bo', 'bp', 'bi', 'cx', 'gt', 'bd'].map((k) => gunzip(D[k])),
  );
  const V16 = new Uint16Array(blk),
    O32 = new Uint32Array(bo),
    I16 = new Uint16Array(bi),
    CX = new Uint16Array(cx),
    park = new Uint8Array(bp),
    nB = D.n[2],
    [ox, oz] = D.o;
  const GT = new Uint16Array(gt),
    gateOf = (i) => {
      const o = i * 4;
      return GT[o] || GT[o + 1] || GT[o + 2]
        ? [GT[o] / 2 + ox, GT[o + 1] / 2 + oz, GT[o + 2] / 2 + ox, GT[o + 3] / 2 + oz]
        : null;
    };
  const dist = new Uint8Array(bd),
    B = {
      n: nB,
      dist,
      gate: gateOf,
      park,
      cache: [],
      paths: [],
      ring(i) {
        if (this.cache[i]) return this.cache[i];
        const a = [];
        for (let k = O32[i]; k < O32[i + 1]; k++) a.push(V16[k * 2] / 2 + ox, V16[k * 2 + 1] / 2 + oz);
        return (this.cache[i] = a);
      },
      at: (i) => [CX[i * 2] / 2 + ox, CX[i * 2 + 1] / 2 + oz],
    };
  B.inside = (b, x, z, m) => {
    const P = B.ring(b);
    let c = false,
      d = 1e9;
    for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
      const ax = P[j],
        az = P[j + 1],
        bx = P[i],
        bz = P[i + 1];
      if (bz > z !== az > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) c = !c;
      const dx = bx - ax,
        dz = bz - az,
        t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    return c && d > m;
  };
  B.venue = new Map();
  {
    const free = [];
    for (let i = 0; i < nB; i++) if (park[i] === 3) free.push(i);
    for (const v of venues) {
      let k = -1,
        bd = 60;
      for (const i of free) {
        const [x, z] = B.at(i),
          e = Math.hypot(x - v[2], z - v[3]);
        if (e < bd) (bd = e), (k = i);
      }
      if (k >= 0) B.venue.set(k, v);
    }
  }
  for (let i = 0; i < nB; i++) {
    const gate = gateOf(i);
    if (!gate) continue;
    const [x0, z0, x1, z1] = gate;
    const [mx, mz] = B.at(i);
    const path = [];
    for (let t = 0; t <= 1.001; t += 0.125) {
      const u = 1 - t;
      const k = 2 * u * t * 1.4;
      path.push(x0 * u + x1 * t + (mx - (x0 + x1) / 2) * k, z0 * u + z1 * t + (mz - (z0 + z1) / 2) * k);
    }
    B.paths[i] = path;
  }
  B.facts = (b) => I16.subarray(b * 5, b * 5 + 5);
  return { blocks: B, lots: decodeLots(bld, D.o, D.bc), tree };
}
