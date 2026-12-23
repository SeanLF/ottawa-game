export function rng(s) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const arch = (L, k) => (k === 3 ? 1.9 : k === 2 ? 5.5 : Math.min(4.6, 1.4 + L * 0.035));

export const lineOf = (p) => {
  const n = p.length / 2,
    c = new Float32Array(n);
  for (let i = 1; i < n; i++) c[i] = c[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
  return { p, c, len: c[n - 1] };
};
export const lineAt = (l, d, o) => {
  d = Math.max(0, Math.min(l.len - 0.01, d));
  let a = 0,
    b = l.c.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    l.c[m] <= d ? (a = m) : (b = m);
  }
  const t = (d - l.c[a]) / (l.c[b] - l.c[a] || 1),
    x0 = l.p[a * 2],
    z0 = l.p[a * 2 + 1],
    dx = l.p[b * 2] - x0,
    dz = l.p[b * 2 + 1] - z0,
    L = Math.hypot(dx, dz) || 1;
  o.x = x0 + dx * t;
  o.z = z0 + dz * t;
  o.dx = dx / L;
  o.dz = dz / L;
  return o;
};

export const inRings = (rs, x, z) =>
  rs.some((r) => {
    let c = false;
    for (const P of r)
      for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2)
        if (P[i + 1] > z !== P[j + 1] > z && x < ((P[j] - P[i]) * (z - P[i + 1])) / (P[j + 1] - P[i + 1]) + P[i])
          c = !c;
    return c;
  });
export const nearestOnLine = (l, x, z) => {
  let best = 1e9;
  for (let i = 1; i < l.c.length; i++) {
    const ax = l.p[i * 2 - 2],
      az = l.p[i * 2 - 1],
      dx = l.p[i * 2] - ax,
      dz = l.p[i * 2 + 1] - az,
      t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};
