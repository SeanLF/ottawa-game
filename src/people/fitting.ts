// @ts-nocheck
import { Euler, Quaternion, Vector3 } from "three";
import { SHAPES } from "./ict.ts";

/** Least squares for a small full table, by Cholesky; three has nothing for this and no library here does. */
const solve = (A, b, n) => {
  const L = Float64Array.from(A),
    x = Float64Array.from(b);
  for (let i = 0; i < n; i += 1)
    for (let j = 0; j <= i; j += 1) {
      let s = L[i * n + j];
      for (let k = 0; k < j; k += 1) s -= L[i * n + k] * L[j * n + k];
      L[i * n + j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j * n + j];
    }
  for (let i = 0; i < n; i += 1) {
    let s = x[i];
    for (let k = 0; k < i; k += 1) s -= L[i * n + k] * x[k];
    x[i] = s / L[i * n + i];
  }
  for (let i = n - 1; i >= 0; i -= 1) {
    let s = x[i];
    for (let k = i + 1; k < n; k += 1) s -= L[k * n + i] * x[k];
    x[i] = s / L[i * n + i];
  }
  return x;
};
/** Place, turn, size and the shares of the shapes that bring the model nearest to `spots` (corner, place, weight). `strict` keeps the head an ordinary one. */
export const fitted = ({ at, heads }, spots, strict) => {
  const n = 7 + SHAPES,
    w = new Float64Array(SHAPES),
    turn = new Quaternion(),
    move = new Vector3(),
    v = new Vector3(),
    b = new Vector3(),
    row = new Float64Array(n * 3);
  let size = 1;
  const shaped = (k) =>
    [0, 1, 2].map((d) => {
      let q = at[k * 3 + d];
      for (let i = 0; i < SHAPES; i += 1) q += heads[i][k * 3 + d] * w[i];
      return q;
    });
  for (let step = 0; step < 6; step += 1) {
    const A = new Float64Array(n * n),
      y = new Float64Array(n);
    for (const { k, p, w: much } of spots) {
      v.fromArray(shaped(k)).applyQuaternion(turn).multiplyScalar(size);
      row.fill(0);
      row[0] = row[n + 1] = row[2 * n + 2] = 1;
      row[4] = v.z;
      row[5] = -v.y;
      row[n + 3] = -v.z;
      row[n + 5] = v.x;
      row[2 * n + 3] = v.y;
      row[2 * n + 4] = -v.x;
      row[6] = v.x;
      row[n + 6] = v.y;
      row[2 * n + 6] = v.z;
      for (let i = 0; i < SHAPES; i += 1) {
        b.fromArray(heads[i], k * 3)
          .applyQuaternion(turn)
          .multiplyScalar(size);
        row[7 + i] = b.x;
        row[n + 7 + i] = b.y;
        row[2 * n + 7 + i] = b.z;
      }
      const off = [p[0] - v.x - move.x, p[1] - v.y - move.y, p[2] - v.z - move.z];
      for (let d = 0; d < 3; d += 1)
        for (let a = 0; a < n; a += 1) {
          const q = row[d * n + a] * much;
          if (!q) continue;
          y[a] += q * off[d];
          for (let c = 0; c <= a; c += 1) A[a * n + c] += q * row[d * n + c];
        }
    }
    for (let a = 0; a < n; a += 1) for (let c = 0; c < a; c += 1) A[c * n + a] = A[a * n + c];
    for (let i = 0; i < SHAPES; i += 1) {
      A[(7 + i) * (n + 1)] += strict;
      y[7 + i] -= strict * w[i];
    }
    for (let a = 0; a < 7; a += 1) A[a * (n + 1)] += 1e-6;
    const d = solve(A, y, n);
    move.add(b.set(d[0], d[1], d[2]));
    turn.premultiply(new Quaternion().setFromEuler(new Euler(d[3], d[4], d[5]))).normalize();
    size *= 1 + d[6];
    for (let i = 0; i < SHAPES; i += 1) w[i] += d[7 + i];
  }
  /** Out of the model into the place of that head: a spot, or only a way. */
  const out = (p, way = false) => {
    v.fromArray(p).applyQuaternion(turn).multiplyScalar(size);
    return (way ? v : v.add(move)).toArray();
  };
  return { size, out, corner: (k) => out(shaped(k)), shaped };
};
/** Bends a net towards where some corners want to be, as evenly as it can (its Laplacian), by conjugate gradients. */
export const bent = (from, near, wants, stiff) => {
  const n = near.length,
    size = n * 3,
    t = new Float64Array(size),
    u = new Float64Array(size),
    W = new Float64Array(n),
    r = new Float64Array(size),
    x = new Float64Array(size),
    q = new Float64Array(size);
  for (const { k, p, w } of wants) {
    W[k] += w;
    for (let d = 0; d < 3; d += 1) r[k * 3 + d] += w * (p[d] - from[k * 3 + d]);
  }
  const times = (d, o) => {
    for (let k = 0; k < n; k += 1)
      for (let c = 0; c < 3; c += 1) {
        let s = 0;
        for (const j of near[k]) s += d[j * 3 + c];
        t[k * 3 + c] = near[k].length ? d[k * 3 + c] - s / near[k].length : 0;
      }
    u.fill(0);
    for (let k = 0; k < n; k += 1)
      for (let c = 0; c < 3; c += 1) {
        const s = t[k * 3 + c];
        u[k * 3 + c] += s;
        for (const j of near[k]) u[j * 3 + c] -= s / near[k].length;
      }
    for (let i = 0; i < size; i += 1) o[i] = stiff * u[i] + (W[Math.floor(i / 3)] + 1e-5) * d[i];
  };
  const p = r.slice(),
    dot = (a, b) => {
      let s = 0;
      for (let i = 0; i < size; i += 1) s += a[i] * b[i];
      return s;
    };
  let left = dot(r, r);
  const end = left * 1e-10;
  for (let step = 0; step < 800 && left > end; step += 1) {
    times(p, q);
    const a = left / dot(p, q);
    for (let i = 0; i < size; i += 1) {
      x[i] += a * p[i];
      r[i] -= a * q[i];
    }
    const now = dot(r, r),
      more = now / left;
    for (let i = 0; i < size; i += 1) p[i] = r[i] + more * p[i];
    left = now;
  }
  return x.map((v, i) => v + from[i]);
};
